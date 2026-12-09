/* ==========================================================================
   PANNELLO DI DESTRA: riquadri che si chiudono (computer)
   --------------------------------------------------------------------------
   Un clic sul titolo di un riquadro («LINEA», «PARTITA»…) lo chiude o lo
   riapre; l'app si ricorda come l'hai lasciato (su questo dispositivo).
   Di partenza sono chiusi quelli che servono meno spesso. Un riquadro
   chiuso mostra accanto al titolo un riassunto di cosa c'è dentro
   (es. «C1 · C3», «#12 · 2 situazioni», «💬 3»), così non serve aprirlo.
   Il contenuto di un riquadro sono gli elementi tra il suo titolo e il
   titolo successivo.
   ========================================================================== */
const Pannello = (() => {
  const CHIAVE = "playbook.pannello-riquadri";
  const CHIUSI_DI_PARTENZA = ["titolo-avversari", "titolo-contro", "titolo-commenti"];
  const pannello = document.getElementById("pannello");
  if (!pannello) return { aggiorna() {} };

  let stato = leggiLocale(CHIAVE) || {}; // chiave → true (aperto) / false (chiuso)
  const titoli = [...pannello.querySelectorAll(":scope > p.titolo-sezione")];
  const slug = (t) => "sez-" + t.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  titoli.forEach((t) => { if (!t.id) t.dataset.chiave = slug(t.textContent); });
  const chiave = (t) => t.id || t.dataset.chiave;
  const aperto = (t) => (chiave(t) in stato ? stato[chiave(t)] : !CHIUSI_DI_PARTENZA.includes(chiave(t)));

  // Gli elementi del riquadro: fino al titolo successivo (o alle azioni in fondo)
  function contenuto(t) {
    const fuori = [];
    for (let e = t.nextElementSibling; e && !e.matches("p.titolo-sezione, .azioni-card"); e = e.nextElementSibling) fuori.push(e);
    return fuori;
  }

  function applica(t) {
    const ap = aperto(t);
    t.classList.toggle("chiuso", !ap);
    t.setAttribute("aria-expanded", String(ap));
    contenuto(t).forEach((e) => e.classList.toggle("riquadro-chiuso", !ap));
  }

  // Titoli chiusi uno sotto l'altro: più vicini (meno spazio sprecato)
  function compatta() {
    let precChiuso = false;
    for (const t of titoli) {
      if (t.hidden) continue;
      const chiuso = t.classList.contains("chiuso");
      t.classList.toggle("attaccato", precChiuso && chiuso);
      precChiuso = chiuso;
    }
  }

  function commuta(t) {
    stato[chiave(t)] = !aperto(t);
    scriviLocale(CHIAVE, stato);
    applica(t);
    compatta();
    if (aperto(t)) {
      // Appena aperto: se finisce fuori dallo schermo, lo portiamo in vista
      const ultimo = contenuto(t).filter((e) => !e.hidden).pop();
      if (ultimo) ultimo.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  titoli.forEach((t) => {
    t.setAttribute("role", "button");
    t.tabIndex = 0;
    t.title = "Clic per chiudere o aprire";
    t.addEventListener("click", () => commuta(t));
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); commuta(t); }
    });
    applica(t);
  });
  compatta();

  /* ---------- Riassunti accanto ai titoli dei riquadri chiusi ---------- */
  const trova = (k) => titoli.find((t) => chiave(t) === k);
  function riassunti() {
    const s = typeof schemaCorrente !== "undefined" ? schemaCorrente : null;
    if (!s) return {};
    const r = {};
    r["sez-formazione"] = nomeFormazione(s);
    const g = s.giocatori.find((x) => x.id === giocatoreSelezionato);
    r["sez-giocatore-selezionato"] = g ? g.etichetta : "";
    const cat = typeof categoriaDi === "function" ? categoriaDi(s) : null;
    r["titolo-categoria"] = [cat ? cat.nome : "", ...(s.tag || []).slice(0, 3).map((x) => "#" + x)].filter(Boolean).join(" · ");
    const avv = (s.avversari || []).length;
    r["titolo-avversari"] = avv ? `${avv} ${avv === 1 ? "pedina" : "pedine"}${s.avversariNascosti ? " (nascoste)" : ""}` : "";
    r["titolo-copertura"] = s.copertura && typeof COPERTURE !== "undefined" ? (COPERTURE.find((c) => c.id === s.copertura) || {}).nome || "" : "";
    const prot = typeof Linea !== "undefined" ? Linea.protezioneDi(s) : null;
    const compiti = typeof Linea !== "undefined" ? Linea.compiti(s).size : 0;
    r["titolo-linea"] = [prot ? prot.nome : "", compiti ? `${compiti} compiti` : "", (s.notaLinea || "").trim() ? "✎ note" : ""].filter(Boolean).join(" · ");
    r["titolo-contro"] = (s.contro || []).map((id) => (id.startsWith("f:") ? id.slice(2) : (typeof DIFESE !== "undefined" && (DIFESE.coperture.find((c) => c.id === id) || {}).sigla) || id.toUpperCase())).join(" · ");
    const sit = (s.situazioni || []).length;
    r["sez-partita"] = [s.chiamata ? "#" + s.chiamata : "", sit ? `${sit} ${sit === 1 ? "situazione" : "situazioni"}` : "", s.meta ? `meta a ${s.meta}` : ""].filter(Boolean).join(" · ");
    const n = typeof Commenti !== "undefined" ? Commenti.quanti(s.id) : 0;
    r["titolo-commenti"] = n ? `💬 ${n}` : "";
    r["sez-note"] = (s.note || "").trim() ? "✎ scritte" : "";
    return r;
  }

  // Chiamata da ridisegna() (app.js) e quando cambiano i commenti
  function aggiorna() {
    const r = riassunti();
    for (const t of titoli) {
      const v = r[chiave(t)] || "";
      if (t.dataset.riassunto !== v) t.dataset.riassunto = v;
    }
    compatta(); // i riquadri visibili cambiano con il lato (attacco / difesa)
  }

  return { aggiorna, apri: (k) => { const t = trova(k); if (t && !aperto(t)) commuta(t); } };
})();
