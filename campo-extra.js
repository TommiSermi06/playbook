/* ==========================================================================
   DISEGNI IN PIÙ SUL CAMPO (computer, telefono, stampa)
   --------------------------------------------------------------------------
   1. END ZONE: schema.meta = yarde dalla linea di meta (1–20). Il campo
      mostra la linea di meta, l'end zone (10 yarde), la linea di fondo e i
      piloni arancioni; oltre il fondo, fuori campo. Con la meta a 10 yarde
      o meno la linea del primo down non c'è («& goal»).
   2. FRECCE DI BLOCCO: dai compiti della linea (linea.js) una freccia breve
      per ogni uomo che blocca, con la «T» in fondo come nei playbook:
      zone, down, pull, pass pro… (si accendono e spengono dal pannello
      «Linea»; valgono per il dispositivo).
   Usano crea(), yDisegno(), LARGHEZZA_CAMPO e YARDE_AVANTI di app.js / campo.js.
   ========================================================================== */
const CampoExtra = (() => {
  const CHIAVE_FRECCE = "playbook.frecce-blocco";
  let frecce = true;
  try { frecce = localStorage.getItem(CHIAVE_FRECCE) !== "no"; } catch (e) { /* niente */ }

  /* ---------- 1. End zone ---------- */
  const metaDi = (schema) => (schema && schema.lato !== "speciali" && schema.meta >= 1 && schema.meta <= 20 ? schema.meta : null);

  function disegnaEndZone(svg, schema, { miniatura = false } = {}) {
    const meta = metaDi(schema);
    if (meta == null || meta >= YARDE_AVANTI) return;
    const g = crea("g", { class: "end-zone" }, svg);
    const fondo = Math.min(meta + 10, YARDE_AVANTI);
    // Copre le linee e i numeri delle yarde: nell'end zone non ci sono
    crea("rect", { x: 0, y: yDisegno(fondo), width: LARGHEZZA_CAMPO, height: fondo - meta, class: "end-zone-base" }, g);
    crea("rect", { x: 0, y: yDisegno(fondo), width: LARGHEZZA_CAMPO, height: fondo - meta, class: "end-zone-prato" }, g);
    // Righe diagonali leggere nell'end zone
    if (!miniatura) {
      const righe = crea("g", { class: "end-zone-righe" }, g);
      for (let x = -12; x < LARGHEZZA_CAMPO + 12; x += 3) {
        crea("line", { x1: x, y1: yDisegno(meta), x2: x + (fondo - meta), y2: yDisegno(fondo), class: "end-zone-riga" }, righe);
      }
      const scritta = crea("text", { x: LARGHEZZA_CAMPO / 2, y: yDisegno(meta + Math.min(5, (fondo - meta) / 2)), "text-anchor": "middle", "dominant-baseline": "central", class: "end-zone-scritta" }, g);
      scritta.textContent = "END ZONE";
    }
    if (meta + 10 < YARDE_AVANTI) {
      crea("rect", { x: 0, y: yDisegno(YARDE_AVANTI), width: LARGHEZZA_CAMPO, height: YARDE_AVANTI - (meta + 10), class: "fuori-campo" }, g);
      crea("line", { x1: 0, x2: LARGHEZZA_CAMPO, y1: yDisegno(meta + 10), y2: yDisegno(meta + 10), class: "linea-fondo" }, g);
    }
    crea("line", { x1: 0, x2: LARGHEZZA_CAMPO, y1: yDisegno(meta), y2: yDisegno(meta), class: "linea-meta" }, g);
    // I piloni agli angoli dell'end zone
    for (const y of [meta, Math.min(meta + 10, YARDE_AVANTI)]) {
      if (y >= YARDE_AVANTI) continue;
      for (const x of [0, LARGHEZZA_CAMPO - 0.7]) crea("rect", { x, y: yDisegno(y) - 0.35, width: 0.7, height: 0.7, class: "pilone" }, g);
    }
  }
  // Con la meta entro 10 yarde il primo down non si disegna («& goal»)
  const conPrimoDown = (schema) => { const m = metaDi(schema); return m == null || m > 10; };

  /* ---------- 2. Frecce di blocco ---------- */
  /* Percorsi in yarde: [verso destra, in avanti]. «dentro» = verso il
     pallone, «fuori» = verso l'esterno. fine: "t" (blocco) o "freccia". */
  function percorso(regola, dentro) {
    const fuori = -dentro;
    switch (regola) {
      case "zona-sx": return { p: [[-1.1, 1.2]], fine: "t" };
      case "zona-dx": return { p: [[1.1, 1.2]], fine: "t" };
      case "base": return { p: [[0, 1.4]], fine: "t" };
      case "down": return { p: [[dentro * 1.3, 1.1]], fine: "t" };
      case "doppio": return { p: [[dentro * 0.8, 1.2]], fine: "t" };
      case "combo": return { p: [[dentro * 0.8, 1.0], [dentro * 0.5, 3.6]], fine: "t" };
      case "secondo": return { p: [[0, 1.0], [dentro * 0.4, 3.8]], fine: "t" };
      case "reach": return { p: [[fuori * 1.5, 0.9]], fine: "t" };
      case "pull-sx": return { p: [[0, -1], [-4, -1], [-5.3, 1.1]], fine: "t" };
      case "pull-dx": return { p: [[0, -1], [4, -1], [5.3, 1.1]], fine: "t" };
      case "trap": return { p: [[0, -0.8], [dentro * 3, -0.8], [dentro * 3.6, 0.9]], fine: "t" };
      case "kick": return { p: [[0, -0.8], [dentro * 4.5, -0.8], [dentro * 5.5, 0.3]], fine: "t" };
      case "cutoff": return { p: [[dentro * 1.2, 0.8]], fine: "t" };
      case "pass": return { p: [[0, -1.3]], fine: "t" };
      case "slide-sx": return { p: [[-1.4, -0.6]], fine: "t" };
      case "slide-dx": return { p: [[1.4, -0.6]], fine: "t" };
      case "man": return { p: [[fuori * 0.4, -1.2]], fine: "t" };
      case "check": return { p: [[0, -0.6], [fuori * 2, 2.4]], fine: "freccia" };
      case "screen": return { p: [[0, -0.8], [fuori * 4, -0.6]], fine: "freccia" };
      default: return null;
    }
  }

  function disegnaBlocchi(svg, schema, { miniatura = false } = {}) {
    if (!frecce || miniatura || typeof Linea === "undefined" || !schema || schema.lato !== "attacco") return;
    const compiti = Linea.compiti(schema);
    if (!compiti.size) return;
    const centro = typeof CENTRO !== "undefined" ? CENTRO : LARGHEZZA_CAMPO / 2;
    const specchio = schema.ribaltato ? -1 : 1; // ribaltato: «a sinistra» diventa «a destra»
    const gr = crea("g", { class: "frecce-blocco" }, svg);
    for (const [g, c] of compiti) {
      const dentro = g.x <= centro + 0.3 ? 1 : -1;
      const def = percorso(c.regola, dentro);
      if (!def) continue;
      const punti = [[g.x, g.y], ...def.p.map(([dx, dy]) => [g.x + dx * (c.regola.endsWith("-sx") || c.regola.endsWith("-dx") ? specchio : 1), g.y + dy])];
      // Si parte dal bordo della pedina, non dal centro
      const [x0, y0] = punti[0], [x1, y1] = punti[1];
      const l0 = Math.hypot(x1 - x0, y1 - y0) || 1;
      punti[0] = [x0 + ((x1 - x0) / l0) * 0.95, y0 + ((y1 - y0) / l0) * 0.95];
      crea("polyline", { points: punti.map(([x, y]) => `${x},${yDisegno(y)}`).join(" "), class: "freccia-blocco" }, gr);
      // La fine: la «T» del blocco o la punta
      const [ax, ay] = punti[punti.length - 2], [bx, by] = punti[punti.length - 1];
      const ang = Math.atan2(-(by - ay), bx - ax); // nel disegno l'asse y è al contrario
      const X = bx, Y = yDisegno(by);
      if (def.fine === "t") {
        const px = Math.cos(ang + Math.PI / 2) * 0.55, py = Math.sin(ang + Math.PI / 2) * 0.55;
        crea("line", { x1: X - px, y1: Y - py, x2: X + px, y2: Y + py, class: "freccia-blocco t" }, gr);
      } else {
        const l = 0.6;
        const p1 = `${X},${Y}`;
        const p2 = `${X - Math.cos(ang - 0.45) * l},${Y - Math.sin(ang - 0.45) * l}`;
        const p3 = `${X - Math.cos(ang + 0.45) * l},${Y - Math.sin(ang + 0.45) * l}`;
        crea("polygon", { points: `${p1} ${p2} ${p3}`, class: "punta-blocco" }, gr);
      }
    }
  }

  function impostaFrecce(v) {
    frecce = Boolean(v);
    try { localStorage.setItem(CHIAVE_FRECCE, frecce ? "si" : "no"); } catch (e) { /* niente */ }
  }

  return { disegnaEndZone, conPrimoDown, disegnaBlocchi, metaDi, get frecce() { return frecce; }, impostaFrecce };
})();
