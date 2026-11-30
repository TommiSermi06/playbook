/* ==========================================================================
   MARCATURA A UOMO (computer, schemi di difesa)
   --------------------------------------------------------------------------
   Selezioni un difensore (es. un C) → «A uomo» nel menu (tasto U):
   - l'app lo collega da sola al ricevitore avversario più vicino (tra quelli
     non ancora marcati), con una linea tratteggiata senza freccia;
   - per cambiare uomo basta cliccare un'altra pedina avversaria (finché il
     difensore è in scelta, le pedine avversarie si illuminano);
   - Canc (o «Togli la marcatura») la toglie.
   Dato salvato: g.uomo = id della pedina avversaria (avversari.js la disegna).
   ========================================================================== */
const Uomo = {
  difensore: null, // id del difensore che sta scegliendo l'uomo

  inScelta() {
    return Boolean(this.difensore) && Boolean(schemaCorrente) && schemaCorrente.giocatori.some((g) => g.id === this.difensore);
  },

  fine() {
    if (!this.difensore) return;
    this.difensore = null;
    document.body.classList.remove("scegli-uomo");
  },

  // Chi si può marcare: ricevitori e back (non la linea né il QB); se non ce ne sono, tutti
  candidati() {
    const lista = avversariVisibili(schemaCorrente);
    const lato = latoAvversario(schemaCorrente);
    const buoni = lista.filter((a) => ["ricevitori", "back"].includes(ruoloDi(lato, a.etichetta)));
    return buoni.length ? buoni : lista;
  },

  marca(g) {
    if (!g || schemaBloccato()) return;
    const candidati = this.candidati();
    if (!candidati.length) {
      mostraAvviso("Per la marcatura a uomo metti prima l'attacco avversario: pannello «Attacco avversario» qui a destra");
      return;
    }
    // Il più vicino, preferendo chi non è già marcato da un altro difensore
    const presi = new Set(schemaCorrente.giocatori.filter((x) => x.id !== g.id && x.uomo).map((x) => x.uomo));
    const scelto = [...candidati].sort((a, b) =>
      (presi.has(a.id) - presi.has(b.id)) || (Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y)))[0];
    ricordaStato();
    g.uomo = scelto.id;
    delete g.traccia; // un compito alla volta
    this.difensore = g.id;
    document.body.classList.add("scegli-uomo");
    chiudiMenuTracce();
    ridisegna();
    salvaTraPoco();
    mostraAvviso(`${testoPedina(g)} a uomo su ${testoPedina(scelto)}: per cambiarlo clicca un'altra pedina avversaria`, annulla);
  },

  scegli(a) {
    const g = schemaCorrente.giocatori.find((x) => x.id === this.difensore);
    this.fine();
    if (!g || schemaBloccato()) return;
    if (g.uomo === a.id) return;
    ricordaStato();
    g.uomo = a.id;
    delete g.traccia;
    selezionaGiocatore(g.id);
    ridisegna();
    salvaTraPoco();
    mostraAvviso(`${testoPedina(g)} ora marca ${testoPedina(a)}`, annulla);
  },

  togli(g) {
    if (!g || !g.uomo || schemaBloccato()) return;
    ricordaStato();
    delete g.uomo;
    this.fine();
    chiudiMenuTracce();
    ridisegna();
    salvaTraPoco();
    mostraAvviso("Marcatura a uomo tolta", annulla);
  },
};

// Esc chiude la scelta dell'uomo
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && Uomo.difensore) Uomo.fine();
});
