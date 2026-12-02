/* ==========================================================================
   AVVERSARI IN TRASPARENZA (computer): metterli e spostarli
   --------------------------------------------------------------------------
   Nel pannello a destra, sezione «Avversari»:
   - «Carica…»: una formazione pronta, una delle tue o uno schema del
     playbook dell'altro lato (solo le posizioni)
   - le pedine: un clic ne aggiunge una nella sua posizione tipica
   - Mostra / nascondi, Togli tutti
   Sul campo le pedine avversarie si trascinano come le tue (i tuoi
   giocatori hanno la precedenza se sono sovrapposti); clic per sceglierne
   una, Canc per toglierla. Tutto con Annulla (Ctrl+Z).
   ========================================================================== */

const Avversari = { sel: null }; // id della pedina avversaria scelta

const nuovoIdAvversario = () => "a_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// Pedine dell'altro lato (come la tavolozza, ma per l'avversario)
function pedineAvversarie() {
  const lato = latoAvversario(schemaCorrente);
  const flag = formatoDi(schemaCorrente).flag;
  if (lato === "speciali") return PEDINE_SPECIALI.flatMap((p) => p.sigle);
  if (lato === "attacco") {
    return flag ? ["C", "QB", "RB", "X", "Y", "Z", "H", "WR"] : ["C", "G", "T", "QB", "RB", "FB", "X", "Y", "Z", "H", "TE"];
  }
  return flag ? ["R", "W", "M", "C", "FS", "SS", "NB"] : ["E", "T", "N", "DE", "W", "M", "S", "B", "C", "FS", "SS", "NB"];
}

// Pedina avversaria sotto il mouse (se visibili)
function avversarioVicino(p) {
  let migliore = null, distanza = 1.4;
  for (const g of avversariVisibili(schemaCorrente)) {
    const d = Math.hypot(g.x - p.x, yDisegno(g.y) - p.y);
    if (d < distanza) { distanza = d; migliore = g; }
  }
  return migliore;
}

// Posizione tipica di una pedina avversaria (dalle formazioni pronte dell'altro lato)
function posizioneAvversario(sigla) {
  const lato = latoAvversario(schemaCorrente);
  const occupati = schemaCorrente.avversari || [];
  const libero = (x, y) => occupati.every((g) => Math.hypot(g.x - x, g.y - y) > 1.6);
  const formato = formatoDi(schemaCorrente).id;
  for (const f of formazioniAvversarie(formato, true)) {
    for (const g of f.giocatori) if (g.etichetta === sigla && libero(g.x, g.y)) return { x: g.x, y: g.y };
  }
  const base = versoAvversario(schemaCorrente) === "attacco" ? { x: CENTRO, y: -4 } : { x: CENTRO, y: 5 };
  for (let passo = 0; passo < 20; passo++) {
    const x = base.x + (passo % 2 ? 1 : -1) * Math.ceil(passo / 2) * 2.4;
    if (libero(x, base.y)) return { x, y: base.y };
  }
  return base;
}

/* Formazioni pronte per l'avversario. Special teams: solo le unità
   dall'altra parte della linea, con quella "naturale" per prima
   (Kickoff → Kick return, Punt → Punt return…). */
function formazioniAvversarie(formato, ancheAltriFormati = false) {
  const lato = latoAvversario(schemaCorrente);
  let lista = [...formazioniPronte(lato, formato), ...(ancheAltriFormati ? FORMAZIONI[lato].filter((x) => x.formato !== formato) : [])];
  if (lato === "speciali") {
    const verso = versoAvversario(schemaCorrente);
    const naturale = CONTRO_UNITA[schemaCorrente.categoria];
    lista = lista.filter((f) => versoUnita(f.categoria) === verso)
      .sort((a, b) => (b.categoria === naturale) - (a.categoria === naturale));
  }
  return lista;
}

/* ---------- Azioni ---------- */
function aggiungiAvversario(sigla) {
  if (schemaBloccato()) return;
  const lista = schemaCorrente.avversari = schemaCorrente.avversari || [];
  const max = formatoDi(schemaCorrente).giocatori;
  if (lista.length >= max) { mostraAvviso(`Gli avversari in campo sono già ${max}`); return; }
  ricordaStato();
  const lato = latoAvversario(schemaCorrente);
  const pos = posizioneAvversario(sigla);
  const g = { id: nuovoIdAvversario(), etichetta: sigla, x: +pos.x.toFixed(1), y: limitaY(versoAvversario(schemaCorrente), pos.y, { avvisa: false }), forma: formaAvversario(lato, sigla) };
  lista.push(g);
  schemaCorrente.avversariNascosti = false;
  Avversari.sel = g.id;
  ridisegna();
  salvaTraPoco();
}

function caricaAvversari(chiave) {
  if (!chiave || schemaBloccato()) return;
  const lato = latoAvversario(schemaCorrente);
  const [tipo, id] = chiave.split(":");
  let giocatori = [];
  if (tipo === "schema") {
    const s = Dati.trova(id);
    giocatori = s ? s.giocatori : [];
  } else {
    giocatori = giocatoriDaFormazione(lato, id);
  }
  if (!giocatori.length) return;
  ricordaStato();
  schemaCorrente.avversari = giocatori.map((g) => ({
    id: nuovoIdAvversario() + Math.random().toString(36).slice(2, 4),
    etichetta: g.etichetta,
    x: g.x,
    y: limitaY(versoAvversario(schemaCorrente), g.y, { avvisa: false }),
    forma: g.forma || formaAvversario(lato, g.etichetta),
  }));
  schemaCorrente.avversariNascosti = false;
  Avversari.sel = null;
  for (const g of schemaCorrente.giocatori) delete g.uomo; // avversari nuovi: le vecchie marcature non valgono più
  ridisegna();
  salvaTraPoco();
  mostraAvviso(`${lato === "speciali" ? "Squadra avversaria caricata" : lato === "difesa" ? "Difesa avversaria caricata" : "Attacco avversario caricato"}: trascina le pedine dove vuoi`, annulla);
}

function togliAvversari() {
  if (!(schemaCorrente.avversari || []).length || schemaBloccato()) return;
  ricordaStato();
  schemaCorrente.avversari = [];
  Avversari.sel = null;
  for (const g of schemaCorrente.giocatori) delete g.uomo;
  ridisegna();
  salvaTraPoco();
  mostraAvviso("Avversari tolti", annulla);
}

function togliAvversarioScelto() {
  const lista = schemaCorrente.avversari || [];
  const g = lista.find((x) => x.id === Avversari.sel);
  if (!g || schemaBloccato()) return false;
  ricordaStato();
  schemaCorrente.avversari = lista.filter((x) => x.id !== g.id);
  Avversari.sel = null;
  for (const d of schemaCorrente.giocatori) if (d.uomo === g.id) delete d.uomo;
  ridisegna();
  salvaTraPoco();
  mostraAvviso(`${g.etichetta} avversario tolto`, annulla);
  return true;
}

function commutaAvversariVisibili() {
  schemaCorrente.avversariNascosti = !schemaCorrente.avversariNascosti;
  Avversari.sel = null;
  ridisegna();
  salvaTraPoco();
}

/* Gli schemi dell'altro lato negli ALTRI playbook (es. la difesa dei Rhinos
   disegnata in un playbook a parte): [{ pb, schemi }] per playbook.
   Si caricano come avversari senza copiarli (Dati.trova li trova tutti). */
function schemiAvversariAltriPlaybook(schema, idPbAttuale) {
  const lato = latoAvversario(schema);
  const verso = versoAvversario(schema);
  const tutti = Dati.tutti().filter((s) => s.lato === lato && !s.bozza && (s.giocatori || []).length
    && s.playbook && s.playbook !== idPbAttuale && (lato !== "speciali" || versoSchema(s) === verso));
  return Playbook.tutti().filter((p) => p.id !== idPbAttuale)
    .map((p) => ({ pb: p, schemi: tutti.filter((s) => s.playbook === p.id) }))
    .filter((x) => x.schemi.length)
    .sort((a, b) => a.pb.nome.localeCompare(b.pb.nome, "it"));
}

/* ---------- Pannello «Avversari» ---------- */
function mostraPannelloAvversari() {
  const box = $("#pannello-avversari");
  if (!box || !schemaCorrente) return;
  const lato = latoAvversario(schemaCorrente);
  const formato = formatoDi(schemaCorrente).id;
  const lista = schemaCorrente.avversari || [];
  const speciali = lato === "speciali";
  $("#titolo-avversari").textContent = speciali ? "Squadra avversaria" : lato === "difesa" ? "Difesa avversaria" : "Attacco avversario";

  // Cosa si può caricare: le tue formazioni, quelle pronte e gli schemi dell'altro lato
  const mie = FormazioniMie.perLato(lato, formato);
  const pronte = formazioniAvversarie(formato);
  const schemi = schemiDelPlaybook().filter((s) => s.lato === lato && s.giocatori.length && s.id !== schemaCorrente.id
    && (!speciali || versoSchema(s) === versoAvversario(schemaCorrente)));
  const opzioni = (titolo, voci) => voci.length
    ? `<optgroup label="${titolo.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}">${voci.map(([v, n]) => `<option value="${v}">${n.replace(/</g, "&lt;")}</option>`).join("")}</optgroup>` : "";

  box.innerHTML = `
    <p class="testo-secondario aiuto-avversari">${lista.length
      ? `${lista.length} ${lista.length === 1 ? "pedina" : "pedine"} in trasparenza: trascinale sul campo, clic + Canc per toglierne una.`
      : `Opzionale: metti ${speciali ? "la squadra avversaria" : lato === "difesa" ? "la difesa" : "l'attacco"} contro cui giochi, ${speciali ? "tutta" : "tutto"} o solo qualche giocatore.`}</p>
    <select id="carica-avversari">
      <option value="">${lista.length ? "Sostituisci con…" : "Carica una formazione o uno schema…"}</option>
      ${opzioni("Le tue formazioni", mie.map((f) => [`formazione:${f.id}`, f.nome]))}
      ${opzioni("Formazioni pronte", pronte.map((f) => [`formazione:${f.id}`, f.nome]))}
      ${opzioni(speciali ? "Special teams del playbook" : `Schemi di ${lato} del playbook`, schemi.map((s) => [`schema:${s.id}`, s.nome || "Senza nome"]))}
      ${schemiAvversariAltriPlaybook(schemaCorrente, playbookCorrente && playbookCorrente.id)
        .map((x) => opzioni(`Dal playbook «${x.pb.nome}»`, x.schemi.map((s) => [`schema:${s.id}`, s.nome || "Senza nome"]))).join("")}
    </select>
    <p class="etichetta-pedine-avv">Oppure aggiungi una pedina:</p>
    <div class="pedine-avversarie" id="pedine-avversarie"></div>
    ${lista.length ? `<div class="azioni-avversari">
      <label class="riga-mostra"><input type="checkbox" id="mostra-avversari" class="interruttore" ${schemaCorrente.avversariNascosti ? "" : "checked"}> Mostra sul campo</label>
      <button type="button" class="btn-mini distruttiva" id="togli-avversari">Togli tutti</button>
    </div>` : ""}`;

  const pedine = $("#pedine-avversarie");
  for (const sigla of pedineAvversarie()) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `pedina-avv ruolo-${ruoloDi(lato, sigla)}`;
    b.textContent = sigla;
    b.title = `Aggiungi ${sigla}`;
    b.addEventListener("click", () => aggiungiAvversario(sigla));
    pedine.appendChild(b);
  }
  $("#carica-avversari").addEventListener("change", (e) => caricaAvversari(e.target.value));
  if (lista.length) {
    $("#mostra-avversari").addEventListener("change", commutaAvversariVisibili);
    $("#togli-avversari").addEventListener("click", togliAvversari);
  }
}

/* ---------- Trascinamento sul campo (chiamato da app.js) ---------- */
function iniziaTrascinamentoAvversario(g, p) {
  Avversari.sel = g.id;
  return { tipo: "avversario", avversario: g, scostX: g.x - p.x, scostY: yDisegno(g.y) - p.y, prima: istantanea(), mosso: false };
}

function muoviAvversario(t, p, agganciaMezza) {
  const passo = agganciaMezza ? 0.5 : 0.1;
  const g = t.avversario;
  const x = Math.round(Math.min(LARGHEZZA_CAMPO - 0.6, Math.max(0.6, p.x + t.scostX)) / passo) * passo;
  const y = limitaY(versoAvversario(schemaCorrente), Math.round((YARDE_AVANTI - (p.y + t.scostY)) / passo) * passo);
  if (+x.toFixed(1) === g.x && y === g.y) return;
  g.x = +x.toFixed(1);
  g.y = y;
  t.mosso = true;
  disegnaCampo(svgCampo, schemaCorrente, { selezionato: giocatoreSelezionato });
}

function fineTrascinamentoAvversario(t) {
  if (t.mosso) { ricordaStato(t.prima); salvaTraPoco(); }
  ridisegna(); // ridisegna anche il pannello: Ruolo e Numero della pedina scelta
}

/* ---------- Pannello della pedina avversaria scelta: ruolo e #numero ---------- */
function mostraInfoAvversario(box) {
  const g = (schemaCorrente.avversari || []).find((x) => x.id === Avversari.sel);
  if (!g) return false;
  const lato = latoAvversario(schemaCorrente);
  const bloccato = schemaBloccato();
  box.innerHTML = `
    <p class="selezione-titolo"><strong>Avversario in trasparenza</strong>
      <span>${lato === "attacco" ? "Attacco" : lato === "difesa" ? "Difesa" : "Squadra"} avversari${lato === "speciali" ? "a" : "o"}</span></p>
    <label class="riga-campo">
      <span>Ruolo</span>
      <input id="etichetta-avversario" type="text" maxlength="3" autocomplete="off" ${bloccato ? "disabled" : ""}>
    </label>
    <label class="riga-campo">
      <span>Numero</span>
      <span class="campo-numero"><span>#</span><input id="numero-avversario" type="text" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="—" ${bloccato ? "disabled" : ""}></span>
    </label>
    <p class="testo-secondario selezione-aiuto">Con il numero, dentro la pedina compare #numero al posto del ruolo. Maiusc + clic per sceglierne più di una.</p>
    <div class="azioni-selezione">
      <button type="button" class="btn-mini distruttiva" id="togli-avversario" ${bloccato ? "disabled" : ""}>Togli dal campo (Canc)</button>
    </div>`;
  const ruolo = $("#etichetta-avversario"), numero = $("#numero-avversario");
  ruolo.value = g.etichetta;
  numero.value = g.numero || "";
  let ricordato = false;
  const cambia = (fn) => {
    if (!ricordato) { ricordaStato(); ricordato = true; } // un solo Annulla per tutta la scrittura
    fn();
    disegnaCampo(svgCampo, schemaCorrente, {});
    salvaTraPoco();
  };
  ruolo.addEventListener("input", () => cambia(() => {
    const v = ruolo.value.trim().toUpperCase().slice(0, 3);
    if (v) { g.etichetta = v; g.forma = formaAvversario(lato, v); }
  }));
  numero.addEventListener("input", () => cambia(() => {
    const v = (typeof pulisciNumero === "function" ? pulisciNumero(numero.value) : numero.value.replace(/\D/g, "").slice(0, 3));
    if (v) g.numero = v; else delete g.numero;
  }));
  for (const c of [ruolo, numero]) c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "Escape") c.blur(); });
  $("#togli-avversario").addEventListener("click", togliAvversarioScelto);
  return true;
}

/* ---------- Tasti: Canc toglie la pedina avversaria scelta, Esc la deseleziona ---------- */
function tastiAvversari(e, staScrivendo) {
  if (!Avversari.sel || staScrivendo || !schemaCorrente) return false;
  if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return togliAvversarioScelto(); }
  if (e.key === "Escape") { Avversari.sel = null; ridisegna(); return true; }
  return false;
}
