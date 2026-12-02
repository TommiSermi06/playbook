/* ==========================================================================
   COPERTURE AUTOMATICHE (computer, schemi di difesa)
   --------------------------------------------------------------------------
   Nel pannello «Copertura» scegli Cover 0, 1, 2, 2-Man, 3, 4 o 6: l'app dà
   un compito a ogni difensore, da sola:
   - la LINEA (DE, DT, N…) va in rush verso il QB;
   - nelle coperture a ZONA ognuno prende una zona (profonda o sotto)
     disegnata con l'ovale tratteggiato, già della misura giusta;
   - nelle coperture a UOMO ognuno marca un ricevitore o un back
     dell'attacco avversario (se non c'è, ne mette uno pronto);
   - chi avanza va in blitz.
   Chi prende cosa lo decide la posizione: la scelta che fa fare a tutti
   insieme meno strada (algoritmo «ungherese»), con un occhio al ruolo
   (i DB in profondità, i LB sotto o in blitz). Poi puoi ritoccare a mano
   come sempre; Ctrl+Z torna a prima.
   Salva anche schema.copertura = "c3" (per la stampa e il piano partita).
   ========================================================================== */
const COPERTURE = [
  { id: "c0", sigla: "C0", nome: "Cover 0", uomo: true, spiega: "Tutti a uomo, nessuno in profondità: chi avanza va in blitz." },
  { id: "c1", sigla: "C1", nome: "Cover 1", uomo: true, spiega: "Un safety nel mezzo profondo, gli altri a uomo; uno libero nel mezzo (rat)." },
  { id: "c2", sigla: "C2", nome: "Cover 2", uomo: false, spiega: "Due safety a metà campo ciascuno, sotto 5 zone (flat ai corner)." },
  { id: "c2m", sigla: "2M", nome: "Cover 2 Man", uomo: true, spiega: "Due safety a metà campo, sotto tutti a uomo." },
  { id: "c3", sigla: "C3", nome: "Cover 3", uomo: false, spiega: "Tre terzi profondi (corner e free safety), sotto 4 zone." },
  { id: "c4", sigla: "C4", nome: "Cover 4", uomo: false, spiega: "Quattro quarti profondi (quarters), sotto 3 zone." },
  { id: "c6", sigla: "C6", nome: "Cover 6", uomo: false, spiega: "Quarters dal lato forte, metà campo dal lato debole (corner in flat)." },
];

const Coperture = (() => {
  const W = () => LARGHEZZA_CAMPO;
  const C = () => (typeof CENTRO !== "undefined" ? CENTRO : LARGHEZZA_CAMPO / 2);

  /* ---------- Le zone: punto d'arrivo e misura dell'ovale ---------- */
  // lato: -1 sinistra, +1 destra
  const Z = {
    terzo: (i) => ({ nome: "Terzo profondo", x: W() * [1 / 6, 1 / 2, 5 / 6][i], y: 18, rx: 7.5, ry: 3.2, profonda: true, largo: [-1, 0, 1][i] }),
    meta: (lato) => ({ nome: "Metà profonda", x: lato < 0 ? W() * 0.25 : W() * 0.75, y: 18, rx: 11, ry: 3.4, profonda: true }),
    quarto: (i) => ({ nome: "Quarto profondo", x: W() * [0.13, 0.38, 0.62, 0.87][i], y: 16.5, rx: 5.6, ry: 3, profonda: true, largo: [-1, 0, 0, 1][i] }),
    mezzo: () => ({ nome: "Mezzo profondo", x: C(), y: 18, rx: 9, ry: 3.2, profonda: true }),
    flat: (lato, corner = false) => ({ nome: "Zona flat", x: lato < 0 ? W() * 0.14 : W() * 0.86, y: 5.5, rx: 4.6, ry: 2.3, largo: corner ? lato : 0 }),
    curlFlat: (lato) => ({ nome: "Curl-flat", x: lato < 0 ? W() * 0.2 : W() * 0.8, y: 7.5, rx: 5, ry: 2.4 }),
    curl: (lato) => ({ nome: "Zona hook/curl", x: lato < 0 ? W() * 0.33 : W() * 0.67, y: 9.5, rx: 4.2, ry: 2.3 }),
    hook: (lato) => ({ nome: "Zona hook", x: C() + lato * 5, y: 9, rx: 3.8, ry: 2.2 }),
    centro: () => ({ nome: "Zona centrale", x: C(), y: 9.5, rx: 4.2, ry: 2.3 }),
  };

  // Zone sotto, quante ne servono (u = difensori di copertura meno i profondi)
  function sotto(id, u, forte) {
    const debole = -forte;
    const liste = {
      c2: [[Z.centro()], [Z.flat(-1, true), Z.flat(1, true)], [Z.flat(-1, true), Z.centro(), Z.flat(1, true)], [Z.flat(-1, true), Z.curl(-1), Z.curl(1), Z.flat(1, true)], [Z.flat(-1, true), Z.curl(-1), Z.centro(), Z.curl(1), Z.flat(1, true)]],
      c3: [[Z.centro()], [Z.curlFlat(-1), Z.curlFlat(1)], [Z.curlFlat(-1), Z.centro(), Z.curlFlat(1)], [Z.curlFlat(-1), Z.hook(-1), Z.hook(1), Z.curlFlat(1)]],
      c4: [[Z.centro()], [Z.curlFlat(-1), Z.curlFlat(1)], [Z.curlFlat(-1), Z.centro(), Z.curlFlat(1)], [Z.curlFlat(-1), Z.hook(-1), Z.hook(1), Z.curlFlat(1)]],
      c6: [[Z.flat(debole, true)], [Z.flat(debole, true), Z.curlFlat(forte)], [Z.flat(debole, true), Z.centro(), Z.curlFlat(forte)], [Z.flat(debole, true), Z.hook(debole), Z.hook(forte), Z.curlFlat(forte)]],
    }[id] || [];
    if (u <= 0 || !liste.length) return [];
    return liste[Math.min(u, liste.length) - 1];
  }
  function profonde(id, forte) {
    switch (id) {
      case "c1": return [Z.mezzo()];
      case "c2": case "c2m": return [Z.meta(-1), Z.meta(1)];
      case "c3": return [Z.terzo(0), Z.terzo(1), Z.terzo(2)];
      case "c4": return [Z.quarto(0), Z.quarto(1), Z.quarto(2), Z.quarto(3)];
      case "c6": return forte > 0 ? [Z.meta(-1), Z.quarto(2), Z.quarto(3)] : [Z.quarto(0), Z.quarto(1), Z.meta(1)];
      default: return [];
    }
  }

  /* ---------- Chi è chi ---------- */
  const ruolo = (g) => ruoloDi("difesa", g.etichetta);
  // Linea: per sigla, oppure (sigla sconosciuta) chi è attaccato alla linea vicino al pallone
  const eLinea = (g) => ruolo(g) === "dl" && !(g.y > 3.5) || (!RUOLI.difesa.lb.includes(g.etichetta) && !RUOLI.difesa.db.includes(g.etichetta) && g.y <= 1.5 && Math.abs(g.x - C()) <= 7);

  // Il lato forte: dove l'attacco avversario ha più giocatori (senza avversari: destra)
  function latoForte(avv) {
    let s = 0;
    for (const a of avv) if (ruoloDi("attacco", a.etichetta) !== "linea" && ruoloDi("attacco", a.etichetta) !== "qb") s += Math.sign(a.x - C());
    return s < 0 ? -1 : 1;
  }

  /* ---------- Assegnazione con l'algoritmo ungherese ----------
     costi[i][j]: giocatore i al compito j (n ≤ m). Restituisce per ogni i il j. */
  function ungherese(costi) {
    const n = costi.length, m = costi[0] ? costi[0].length : 0;
    if (!n || !m) return [];
    const INF = 1e12;
    const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), via = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i;
      let j0 = 0;
      const minv = new Array(m + 1).fill(INF), usato = new Array(m + 1).fill(false);
      do {
        usato[j0] = true;
        const i0 = p[j0];
        let delta = INF, j1 = 0;
        for (let j = 1; j <= m; j++) {
          if (usato[j]) continue;
          const cur = costi[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; via[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= m; j++) {
          if (usato[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = via[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const fuori = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j]) fuori[p[j] - 1] = j - 1;
    return fuori;
  }

  /* ---------- Il piano: chi fa cosa ----------
     Restituisce [{ g, tipo: "rush"|"blitz"|"zona"|"uomo", zona?, avv? }] e i ricevitori liberi */
  function piano(schema, id, avversari) {
    const cop = COPERTURE.find((c) => c.id === id);
    const tutti = schema.giocatori || [];
    const linea = tutti.filter(eLinea);
    const altri = tutti.filter((g) => !linea.includes(g));
    const forte = latoForte(avversari);
    const compiti = [];
    // Ogni compito: { tipo, zona?, avv?, x, y (dove va), premio (più alto = più importante) }
    const prof = profonde(id, forte);
    prof.forEach((z) => compiti.push({ tipo: "zona", zona: z, x: z.x, y: z.y - 6, premio: 100000 }));
    if (cop.uomo) {
      const eleggibili = avversari.filter((a) => ["ricevitori", "back"].includes(ruoloDi("attacco", a.etichetta)));
      eleggibili.forEach((a) => compiti.push({ tipo: "uomo", avv: a, x: a.x, y: a.y + 5, premio: ruoloDi("attacco", a.etichetta) === "ricevitori" ? 60000 : 50000 }));
      if (id !== "c0") { const z = Z.centro(); compiti.push({ tipo: "zona", zona: { ...z, nome: "Rat (mezzo)" }, x: z.x, y: z.y - 3, premio: 12000 }); }
    } else {
      const u = Math.max(0, altri.length - prof.length);
      sotto(id, u, forte).forEach((z) => compiti.push({ tipo: "zona", zona: z, x: z.x, y: z.y - 4, premio: 60000 }));
    }
    // Chi avanza: blitz (uno per ogni difensore, così c'è sempre posto)
    altri.forEach(() => compiti.push({ tipo: "blitz", x: C(), y: 0, premio: 0 }));

    // I corner: il DB più largo da ogni lato
    const db = altri.filter((g) => ruolo(g) === "db");
    const corner = new Map();
    for (const lato of [-1, 1]) {
      const c = db.filter((g) => Math.sign(g.x - C()) === lato).sort((a, b) => Math.abs(b.x - C()) - Math.abs(a.x - C()))[0];
      if (c && Math.abs(c.x - C()) > 9) corner.set(c, lato);
    }
    // Costo = (strada da fare + correzioni per il ruolo)², meno il premio del compito:
    // col quadrato nessuno fa una corsa lunghissima perché un altro ne faccia una corta
    const costi = altri.map((g) => compiti.map((c) => {
      let d = Math.hypot(g.x - c.x, g.y - c.y);
      const r = ruolo(g);
      if (c.tipo === "zona" && c.zona.profonda && r !== "db") d += 9; // in profondità meglio i DB
      if (c.tipo === "zona" && c.zona.largo) d += corner.get(g) === c.zona.largo ? -6 : corner.has(g) ? 8 : 4; // la zona larga è del corner di quel lato
      if (c.tipo === "zona" && !c.zona.largo && corner.has(g)) d += c.zona.profonda ? 8 : 6; // le zone in mezzo (e le metà campo) non sono dei corner
      if (c.tipo === "blitz" && r === "db") d += 6; // in blitz meglio i LB
      if (c.tipo === "uomo" && r === "lb" && ruoloDi("attacco", c.avv.etichetta) === "ricevitori" && Math.abs(c.avv.x - C()) > 12) d += 6; // un LB sul ricevitore largo: meglio di no
      return Math.max(0, d) ** 2 - c.premio;
    }));
    const scelta = ungherese(costi);
    const fuori = linea.map((g) => ({ g, tipo: "rush" }));
    altri.forEach((g, i) => { const c = compiti[scelta[i]]; fuori.push({ g, ...c }); });
    const presi = new Set(fuori.filter((x) => x.tipo === "uomo").map((x) => x.avv.id));
    const liberi = cop.uomo ? avversari.filter((a) => ["ricevitori", "back"].includes(ruoloDi("attacco", a.etichetta)) && !presi.has(a.id)) : [];
    return { compiti: fuori, liberi };
  }

  /* ---------- Applicare allo schema aperto ---------- */
  function attaccoDiProva() {
    const pronte = typeof formazioniAvversarie === "function" ? formazioniAvversarie(formatoDi(schemaCorrente).id) : [];
    const f = pronte[0];
    if (!f) return null;
    const giocatori = giocatoriDaFormazione("attacco", f.id);
    schemaCorrente.avversari = giocatori.map((g) => ({
      id: nuovoIdAvversario() + Math.random().toString(36).slice(2, 4),
      etichetta: g.etichetta, x: g.x,
      y: limitaY(versoAvversario(schemaCorrente), g.y, { avvisa: false }),
      forma: g.forma || formaAvversario("attacco", g.etichetta),
    }));
    schemaCorrente.avversariNascosti = false;
    return f.nome;
  }

  function applica(id) {
    if (!schemaCorrente || schemaCorrente.lato !== "difesa" || schemaBloccato()) return;
    const cop = COPERTURE.find((c) => c.id === id);
    if (!cop) return;
    if (!(schemaCorrente.giocatori || []).length) { mostraAvviso("Prima metti i difensori: scegli una formazione qui a destra"); return; }
    ricordaStato();
    let messo = null;
    if (cop.uomo && !avversariVisibili(schemaCorrente).some((a) => ["ricevitori", "back"].includes(ruoloDi("attacco", a.etichetta)))) {
      messo = attaccoDiProva();
      if (!messo) { mostraAvviso("Per la copertura a uomo metti prima l'attacco avversario (pannello qui a destra)"); return; }
    }
    const { compiti, liberi } = piano(schemaCorrente, id, avversariVisibili(schemaCorrente));
    for (const c of compiti) {
      const g = c.g;
      delete g.uomo;
      if (c.tipo === "uomo") { delete g.traccia; g.uomo = c.avv.id; continue; }
      if (c.tipo === "zona") {
        g.traccia = { tipo: "zona", nome: c.zona.nome, punti: [dentroCampo(g, c.zona.x - g.x, c.zona.y - g.y)], zona: { rx: c.zona.rx, ry: c.zona.ry } };
        continue;
      }
      // Rush della linea e blitz: verso il QB, la linea un po' più corta
      const rush = c.tipo === "rush";
      const bx = C() + (g.x - C()) * (rush ? 0.45 : 0.2), by = rush ? -2.5 : -3.5;
      g.traccia = { tipo: "blitz", nome: rush ? "Rush" : "Blitz", punti: [dentroCampo(g, bx - g.x, by - g.y)] };
    }
    schemaCorrente.copertura = id;
    if (!schemaCorrente.categoria || ["zona", "uomo"].includes(schemaCorrente.categoria)) schemaCorrente.categoria = cop.uomo ? "uomo" : "zona";
    if (typeof Uomo !== "undefined") Uomo.fine();
    giocatoreSelezionato = null;
    ridisegna();
    salvaTraPoco();
    const blitz = compiti.filter((c) => c.tipo === "blitz").length;
    const parti = [`${cop.nome}: compiti assegnati`];
    if (blitz) parti.push(`${blitz} in blitz`);
    if (messo) parti.push(`attacco di prova «${messo}» (cambialo a destra)`);
    if (liberi.length) parti.push(`liberi: ${liberi.map((a) => a.etichetta).join(", ")}`);
    mostraAvviso(parti.join(" · "), annulla);
  }

  // Togli tutti i compiti (tracce difensive e marcature)
  function togli() {
    if (!schemaCorrente || schemaBloccato()) return;
    if (!schemaCorrente.giocatori.some((g) => g.traccia || g.uomo)) return;
    ricordaStato();
    for (const g of schemaCorrente.giocatori) { delete g.traccia; delete g.uomo; }
    delete schemaCorrente.copertura;
    ridisegna();
    salvaTraPoco();
    mostraAvviso("Compiti tolti", annulla);
  }

  /* ---------- Pannello nell'editor ---------- */
  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function mostra() {
    const box = document.getElementById("pannello-copertura");
    const titolo = document.getElementById("titolo-copertura");
    if (!box || !schemaCorrente) return;
    const difesa = schemaCorrente.lato === "difesa";
    box.hidden = titolo.hidden = !difesa;
    if (!difesa) return;
    const vietato = (typeof modificheVietate === "function" && modificheVietate()) || schemaCorrente.bloccato;
    box.innerHTML = "";
    box.appendChild(el("p", "testo-secondario aiuto-copertura", vietato
      ? (schemaCorrente.copertura ? `Copertura: ${COPERTURE.find((c) => c.id === schemaCorrente.copertura)?.nome || ""}` : "Nessuna copertura scelta")
      : "Un clic e ogni difensore ha il suo compito: zone, uomo, rush e blitz. Poi ritocca a mano."));
    if (vietato) return;
    const riga = el("div", "coperture-scelte");
    for (const c of COPERTURE) {
      const b = el("button", "copertura-btn" + (schemaCorrente.copertura === c.id ? " attiva" : ""), c.sigla);
      b.type = "button";
      b.title = `${c.nome} — ${c.spiega}`;
      b.dataset.copertura = c.id;
      b.addEventListener("click", () => applica(c.id));
      riga.appendChild(b);
    }
    box.appendChild(riga);
    const scelta = COPERTURE.find((c) => c.id === schemaCorrente.copertura);
    if (scelta) box.appendChild(el("p", "copertura-spiega", `${scelta.nome}: ${scelta.spiega}`));
    if (schemaCorrente.giocatori.some((g) => g.traccia || g.uomo)) {
      const t = el("button", "btn-mini distruttiva copertura-togli", "Togli tutti i compiti");
      t.type = "button";
      t.addEventListener("click", togli);
      box.appendChild(t);
    }
  }

  return { applica, togli, mostra, piano, ungherese };
})();
