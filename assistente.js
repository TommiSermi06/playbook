/* ==========================================================================
   IL MISTER: l'assistente che cammina in fondo allo schermo (anteprima)
   --------------------------------------------------------------------------
   Un piccolo allenatore con cappellino e lavagnetta passeggia lungo il
   fondo della finestra. Si ferma ogni tanto, si guarda intorno; un clic
   apre la chat.
   Per ora NON ha un'intelligenza artificiale collegata (costa: lo decide
   il proprietario dell'app). Già adesso però:
   - disegna le route su richiesta: «a X metti una post», «X e Z slant»,
     «togli la traccia a Y»… (con Ctrl+Z si torna indietro) e dice due
     parole sulla route scelta;
   - annota le idee del coach («idea: …» oppure il pulsante 📝) in un
     taccuino che sarà la sua memoria quando avrà il cervello;
   - ricorda la conversazione (su questo computer, per account).
   Si accende e spegne con il pulsante 🧢 (in fondo alla barra laterale e
   nella pagina dei playbook): di base è spento per tutti.
   ========================================================================== */

const Mister = {
  attivo: false,
  x: 0,              // posizione (px dal bordo sinistro della zona)
  verso: 1,          // 1 = cammina a destra, -1 a sinistra
  fermoFino: 0,      // fino a quando resta fermo (ms)
  ultimoFrame: 0,
  aperto: false,
  el: null,
};

const chiaveMister = (cosa) => `playbook.mister.${cosa}.${(typeof Cloud !== "undefined" && Cloud.utente && Cloud.utente.id) || "locale"}`;
const leggiMister = (cosa, predefinito) => leggiLocale(chiaveMister(cosa)) || predefinito;
const scriviMister = (cosa, valore) => scriviLocale(chiaveMister(cosa), valore);

/* ---------- L'omino (SVG) ---------- */
const SVG_MISTER = `
<svg viewBox="0 0 60 80" width="52" height="70" aria-hidden="true">
  <ellipse class="m-ombra" cx="30" cy="77" rx="15" ry="3"/>
  <g class="m-gamba m-gamba-dietro"><path d="M27 52 L25 70" /><path d="M25 70 l-5 1" class="m-scarpa"/></g>
  <g class="m-gamba m-gamba-avanti"><path d="M33 52 L35 70" /><path d="M35 70 l5 1" class="m-scarpa"/></g>
  <path class="m-corpo" d="M20 34 q10 -6 20 0 l2 20 h-24 z"/>
  <path class="m-colletto" d="M26 30 l4 5 l4 -5"/>
  <g class="m-braccio-lavagna"><path class="m-braccio" d="M40 36 l6 9"/><rect class="m-lavagna" x="41" y="40" width="11" height="14" rx="1.5"/><path class="m-segno" d="M44 44 l5 0 M44 47 l3 0 M44 50 l4 0"/></g>
  <path class="m-braccio" d="M20 36 l-5 10"/>
  <g class="m-testa">
    <circle class="m-viso" cx="30" cy="22" r="9"/>
    <path class="m-cappello" d="M20.6 20.5 C20.6 14.5 24.6 11.6 30 11.6 C35.4 11.6 39.4 14.5 39.4 20.5 Z"/>
    <path class="m-visiera" d="M37.5 19.4 C41.5 19 45 19.6 46.5 21.2 C42.5 21.9 39.5 21.6 37 21 Z"/>
    <circle class="m-bottone" cx="30" cy="11.9" r="1.1"/>
    <circle class="m-occhio" cx="33" cy="22.5" r="1.1"/>
    <path class="m-bocca" d="M31 26.5 q2 1.2 4 0"/>
    <path class="m-fischietto" d="M29 30 q-2 4 1 6"/>
  </g>
</svg>`;

function creaMister() {
  if (Mister.el) return;
  const omino = document.createElement("button");
  omino.type = "button";
  omino.className = "mister";
  omino.id = "mister";
  omino.title = "Il Mister: clicca per parlargli";
  omino.setAttribute("aria-label", "Apri la chat con il Mister");
  omino.innerHTML = `${SVG_MISTER}<span class="mister-fumetto" id="mister-fumetto"></span>`;
  omino.addEventListener("click", () => (Mister.aperto ? chiudiChatMister() : apriChatMister()));
  omino.addEventListener("mouseenter", () => { Mister.fermoFino = Infinity; omino.classList.add("fermo"); fumetto("Chiedimi qualcosa!"); });
  omino.addEventListener("mouseleave", () => { if (!Mister.aperto) Mister.fermoFino = performance.now() + 800; });
  document.body.appendChild(omino);

  const chat = document.createElement("section");
  chat.className = "chat-mister";
  chat.id = "chat-mister";
  chat.hidden = true;
  chat.innerHTML = `
    <header class="chat-mister-testa">
      <span class="chat-mister-avatar">🧢</span>
      <span class="chat-mister-titoli"><strong>Il Mister</strong><span>Anteprima · disegno le route e annoto le tue idee</span></span>
      <button type="button" class="chat-mister-btn" id="mister-idee" title="Il taccuino delle idee">📝</button>
      <button type="button" class="chat-mister-btn" id="mister-chiudi" title="Chiudi (Esc)">✕</button>
    </header>
    <div class="chat-mister-messaggi" id="mister-messaggi"></div>
    <div class="chat-mister-proposte" id="mister-proposte"></div>
    <form class="chat-mister-scrivi" id="mister-modulo">
      <textarea id="mister-testo" rows="1" placeholder="Es. «a X metti una post» oppure «idea: …»"></textarea>
      <button type="submit" class="chat-mister-invia" title="Invia (Invio)">➤</button>
    </form>`;
  document.body.appendChild(chat);
  Mister.el = omino;

  $("#mister-chiudi").addEventListener("click", chiudiChatMister);
  $("#mister-idee").addEventListener("click", mostraIdeeMister);
  const testo = $("#mister-testo");
  testo.addEventListener("keydown", (e) => {
    e.stopPropagation(); // le lettere non devono attivare le scorciatoie dell'editor
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); inviaAlMister(); }
    // Ctrl+Z con la casella vuota: annulla l'ultima modifica allo schema (anche quelle fatte dal Mister)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !testo.value && typeof annulla === "function" && schemaCorrente) {
      e.preventDefault();
      if (e.shiftKey) ripeti(); else annulla();
    }
    if (e.key === "Escape") chiudiChatMister();
  });
  testo.addEventListener("input", () => { testo.style.height = "auto"; testo.style.height = Math.min(110, testo.scrollHeight) + "px"; });
  $("#mister-modulo").addEventListener("submit", (e) => { e.preventDefault(); inviaAlMister(); });
}

/* ---------- La passeggiata ---------- */
function zonaMister() {
  const centro = document.querySelector(".centro");
  const editor = $("#editor");
  if (centro && editor && !editor.hidden && !document.body.classList.contains("in-home")) {
    const r = centro.getBoundingClientRect();
    return { sinistra: r.left + 10, destra: r.right - 70 };
  }
  return { sinistra: 10, destra: innerWidth - 70 };
}

function passoMister(adesso) {
  if (!Mister.attivo) return;
  const dt = Math.min(64, adesso - (Mister.ultimoFrame || adesso));
  Mister.ultimoFrame = adesso;
  const z = zonaMister();
  const omino = Mister.el;
  // Non si vede nella schermata d'accesso
  const accesso = $("#intro") && !$("#intro").hidden && getComputedStyle($("#intro")).display !== "none";
  omino.classList.toggle("nascosto", Boolean(accesso));
  const fermo = Mister.aperto || adesso < Mister.fermoFino || matchMedia("(prefers-reduced-motion: reduce)").matches;
  omino.classList.toggle("fermo", fermo);
  if (!fermo) {
    Mister.x += Mister.verso * dt * 0.035; // circa 35 px al secondo
    if (Mister.x > z.destra) { Mister.x = z.destra; Mister.verso = -1; pausaMister(); }
    if (Mister.x < z.sinistra) { Mister.x = z.sinistra; Mister.verso = 1; pausaMister(); }
    // ogni tanto si ferma a guardarsi intorno
    if (Math.random() < dt / 9000) pausaMister();
  }
  Mister.x = Math.max(z.sinistra, Math.min(z.destra, Mister.x));
  omino.style.transform = `translateX(${Math.round(Mister.x)}px)`;
  omino.classList.toggle("verso-sinistra", Mister.verso < 0);
  posizionaChatMister();
  requestAnimationFrame(passoMister);
}

function pausaMister() {
  Mister.fermoFino = performance.now() + 1500 + Math.random() * 3500;
  if (Math.random() < 0.35) {
    const frasi = ["Hmm… bella questa formazione.", "Serve una mano con uno schema?", "Ti ascolto, coach!", "Hai provato a ribaltarlo?", "Una post qui ci starebbe…"];
    fumetto(frasi[Math.floor(Math.random() * frasi.length)]);
  }
}

let timerFumetto = null;
function fumetto(testo) {
  const f = $("#mister-fumetto");
  if (!f || Mister.aperto) return;
  f.textContent = testo;
  f.classList.add("visibile");
  clearTimeout(timerFumetto);
  timerFumetto = setTimeout(() => f.classList.remove("visibile"), 2600);
}

function accendiMister(acceso, { salva = true } = {}) {
  Mister.attivo = acceso;
  if (salva) scriviLocale("playbook.mister-acceso", acceso);
  document.querySelectorAll(".btn-mister").forEach((b) => {
    b.classList.toggle("attivo", acceso);
    b.title = acceso ? "Spegni il Mister (assistente in anteprima)" : "Accendi il Mister (assistente in anteprima)";
  });
  if (acceso) {
    creaMister();
    Mister.el.hidden = false;
    if (!Mister.x) Mister.x = zonaMister().sinistra + 40;
    Mister.ultimoFrame = 0;
    requestAnimationFrame(passoMister);
    if (salva) setTimeout(() => fumetto("Ciao coach! Cliccami quando vuoi."), 600);
  } else if (Mister.el) {
    chiudiChatMister();
    Mister.el.hidden = true;
  }
}

/* ---------- La chat ---------- */
function apriChatMister() {
  creaMister();
  Mister.aperto = true;
  $("#mister-fumetto").classList.remove("visibile");
  const chat = $("#chat-mister");
  chat.hidden = false;
  disegnaMessaggiMister();
  mostraProposteMister();
  posizionaChatMister();
  requestAnimationFrame(() => chat.classList.add("visibile"));
  if (!leggiMister("storia", []).length) {
    rispostaMister("Ciao coach! Sono il Mister. 👋\n\nPer ora sono in anteprima: so **disegnare le route** che mi chiedi sullo schema aperto (es. «a X metti una post», «X e Z slant», «togli la traccia a Y») e **annoto le tue idee** («idea: …»). Quando avrò il cervello collegato potrò anche ragionare con te sugli schemi e ricordarmi come pensi.");
  }
  setTimeout(() => $("#mister-testo").focus(), 50);
}
function chiudiChatMister() {
  const chat = $("#chat-mister");
  if (!chat) return;
  Mister.aperto = false;
  Mister.fermoFino = performance.now() + 1200;
  chat.classList.remove("visibile");
  setTimeout(() => { if (!Mister.aperto) chat.hidden = true; }, 180);
}

// La chat sta sopra l'omino, dentro la finestra
function posizionaChatMister() {
  const chat = $("#chat-mister");
  if (!chat || chat.hidden) return;
  const larg = chat.offsetWidth;
  // dentro la zona dove cammina (sopra il campo, non sopra l'elenco o il pannello)
  const z = zonaMister();
  const minimo = Math.max(10, z.sinistra - 4), massimo = Math.min(innerWidth - 10, z.destra + 66) - larg;
  const left = Math.max(minimo, Math.min(massimo, Mister.x + 26 - larg / 2));
  chat.style.left = `${left}px`;
}

// Proposte veloci sotto la chat (cambiano con lo schema aperto)
function mostraProposteMister() {
  const box = $("#mister-proposte");
  if (!box) return;
  box.innerHTML = "";
  const proposte = [];
  if (typeof schemaCorrente !== "undefined" && schemaCorrente && schemaCorrente.lato === "attacco") {
    const ricevitori = schemaCorrente.giocatori.filter((g) => ruoloDi("attacco", g.etichetta) === "ricevitori").map((g) => g.etichetta);
    if (ricevitori[0]) proposte.push(`a ${ricevitori[0]} metti una post`);
    if (ricevitori.length > 1) proposte.push(`${ricevitori[0]} e ${ricevitori[ricevitori.length - 1]} slant`);
  }
  proposte.push("idea: ");
  for (const testo of proposte) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "proposta-mister";
    b.textContent = testo;
    b.addEventListener("click", () => {
      const t = $("#mister-testo");
      t.value = testo;
      t.focus();
      if (!testo.endsWith(" ")) inviaAlMister();
    });
    box.appendChild(b);
  }
}

function disegnaMessaggiMister() {
  const box = $("#mister-messaggi");
  box.innerHTML = "";
  for (const m of leggiMister("storia", [])) box.appendChild(bollaMister(m));
  box.scrollTop = box.scrollHeight;
}

// Un messaggio: testo semplice con **grassetto** e a capo (niente HTML dall'esterno)
function bollaMister(m) {
  const div = document.createElement("div");
  div.className = "bolla-mister " + (m.chi === "coach" ? "da-coach" : "da-mister");
  m.testo.split("\n").forEach((riga, i) => {
    if (i) div.appendChild(document.createElement("br"));
    riga.split(/(\*\*[^*]+\*\*)/).forEach((pezzo) => {
      if (/^\*\*[^*]+\*\*$/.test(pezzo)) div.appendChild(Object.assign(document.createElement("strong"), { textContent: pezzo.slice(2, -2) }));
      else if (pezzo) div.appendChild(document.createTextNode(pezzo));
    });
  });
  return div;
}

function aggiungiMessaggioMister(chi, testo) {
  const storia = leggiMister("storia", []);
  const m = { chi, testo, quando: Date.now() };
  storia.push(m);
  scriviMister("storia", storia.slice(-200)); // si tengono gli ultimi 200 messaggi
  const box = $("#mister-messaggi");
  if (box) { box.appendChild(bollaMister(m)); box.scrollTop = box.scrollHeight; }
}
const rispostaMister = (testo) => aggiungiMessaggioMister("mister", testo);

function inviaAlMister() {
  const campo = $("#mister-testo");
  const testo = campo.value.trim();
  if (!testo) return;
  campo.value = "";
  campo.style.height = "auto";
  aggiungiMessaggioMister("coach", testo);
  // un attimo di "riflessione", poi la risposta
  Mister.el.classList.add("pensa");
  setTimeout(() => {
    Mister.el.classList.remove("pensa");
    rispostaMister(capisciMister(testo));
    mostraProposteMister();
  }, 450);
}

/* ==========================================================================
   COSA SA FARE (senza intelligenza artificiale)
   ========================================================================== */
// Nomi delle route (anche in italiano) → numero dell'albero
const ROUTE_MISTER = [
  [/\bflat\b/, 1], [/\bslant\b/, 2], [/\bcome ?back\b/, 3], [/\b(curl|hook|uncino)\b/, 4], [/\bout\b/, 5],
  [/\bdrag\b/, 6], [/\bcorner\b/, 7], [/\bpost\b/, 8], [/\b(fly|go|streak|vertical[ei]?)\b/, 9],
];
function routeRichiesta(t) {
  const trovate = [];
  for (const [re, n] of ROUTE_MISTER) {
    const g = new RegExp(re.source, "g");
    let m;
    while ((m = g.exec(t))) trovate.push({ n, pos: m.index });
  }
  if (!trovate.length) return null;
  // la route dopo «invece di/che», «al posto di», «anziché», «non» è quella da togliere
  const vecchia = (x) => /(invece (di|del|della|dello|che|d')|al posto (di|del|della|dello)|anziche|non( una| la| il)?)\s*(una |la |il |lo |un )?$/.test(t.slice(Math.max(0, x.pos - 30), x.pos));
  const nuove = trovate.filter((x) => !vecchia(x));
  const scelte = nuove.length ? nuove : trovate;
  scelte.sort((a, b) => a.pos - b.pos);
  return [null, scelte[scelte.length - 1].n];
}

// Due parole su ogni route (la «considerazione», finché non c'è il cervello)
const NOTE_ROUTE = {
  1: "La flat è un'uscita veloce verso la linea laterale: utile contro una difesa che lascia spazio basso fuori, e apre spazio sopra per chi corre dietro.",
  2: "La slant attacca subito l'interno: perfetta contro la marcatura a uomo e i lanci veloci, ma attento al linebacker che scende nella zona hook.",
  3: "La comeback lavora sul cornerback che arretra: se scappa in profondità, il tuo ricevitore si ferma e torna verso la palla.",
  4: "La curl si ferma tra le zone a circa 12 yarde: funziona bene contro la Cover 3 se il linebacker viene attirato fuori dal flat.",
  5: "La out sfrutta la linea laterale: serve un lancio preciso e un QB con il braccio, ma è difficile da coprire per il cornerback che gioca dentro.",
  6: "La drag attraversa il campo: contro l'uomo il ricevitore scappa nel traffico, contro la zona si siede nel buco tra i linebacker.",
  7: "La corner va verso l'angolo della end zone: ottima contro la Cover 2, dove il cornerback resta basso nel flat.",
  8: "La post attacca il centro in profondità: con una safety sola (Cover 1 o 3) può trovare lo spazio alle sue spalle; contro la Cover 2 entra nel buco tra le due safety.",
  9: "La fly è la route più profonda: allunga la difesa e porta via il cornerback, liberando spazio sotto per gli altri.",
};

function capisciMister(testo) {
  const t = testo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  // Idee da ricordare
  const idea = testo.match(/^\s*(idea|ricorda|annota)\s*[:,-]?\s*(.+)$/i);
  if (idea) return annotaIdeaMister(idea[2]);
  if (/\b(le mie idee|taccuino|cosa ricordi)\b/.test(t)) { mostraIdeeMister(); return "Ecco il taccuino qui sopra 📝"; }
  // Disegno delle route: se ne nomina più d'una («invece della slant metti una post»)
  // vale quella nuova, non quella da togliere
  const traccia = routeRichiesta(t);
  const togli = /\b(togli|rimuovi|cancella|elimina)\b.*\b(traccia|route)\b/.test(t);
  if (traccia || togli) return disegnaPerMister(testo, traccia ? traccia[1] : null);
  if (/\b(ciao|buongiorno|buonasera|ehi)\b/.test(t)) return "Ciao coach! Dimmi pure: posso disegnare una route («a X metti una corner») o annotare un'idea («idea: …»).";
  return "Questo per ora non lo so fare: il mio cervello non è ancora collegato. 🧠\nIntanto ho segnato il tuo messaggio: quando sarò pronto ne terrò conto.\n\nAdesso posso:\n• **disegnare una route**: «a X metti una post», «Y e Z slant», «togli la traccia a H»\n• **annotare un'idea**: «idea: provare il trips contro i Lions»";
}

// Trova i giocatori nominati: sigla (X, RB…), numero (#11) o nome (Rossi)
function giocatoriNominati(testo, schema) {
  // «a» ed «e» minuscole sono parole italiane, non le sigle A ed E
  const parole = (testo.match(/#?[A-Za-zÀ-ü0-9]+/g) || [])
    .filter((p) => !/^[aeio]$/.test(p))
    .map((p) => p.toUpperCase());
  return schema.giocatori.filter((g) => parole.some((p) =>
    p === g.etichetta.toUpperCase()
    || (g.numero && (p === "#" + g.numero || p === g.numero))
    || (g.nome && p === g.nome.toUpperCase())));
}

function disegnaPerMister(testo, numeroRoute) {
  if (typeof schemaCorrente === "undefined" || !schemaCorrente) return "Apri prima uno schema: poi dimmi a chi cambiare la route.";
  if (schemaCorrente.bloccato) return "Lo schema è bloccato 🔒: sbloccalo con il lucchetto e poi riprovo.";
  if (typeof modificheVietate === "function" && modificheVietate()) return "Questo playbook è in sola lettura per te: non posso modificarlo.";
  const giocatori = giocatoriNominati(testo, schemaCorrente);
  if (!giocatori.length) {
    const sigle = schemaCorrente.giocatori.map((g) => g.etichetta).join(", ");
    return `A chi la metto? In questo schema ci sono: ${sigle}. Scrivi per esempio «a ${schemaCorrente.giocatori.find((g) => ruoloDi(schemaCorrente.lato, g.etichetta) === "ricevitori")?.etichetta || "X"} metti una post».`;
  }
  ricordaStato(); // un solo Ctrl+Z per tutto
  const fatti = [];
  for (const g of giocatori) {
    const prima = g.traccia ? (g.traccia.nome || infoTipo(g.traccia.tipo).nome) : "nessuna traccia";
    if (numeroRoute) {
      if (schemaCorrente.lato !== "attacco" || senzaAlbero(g)) { fatti.push(`${g.etichetta}: niente albero delle route (${schemaCorrente.lato !== "attacco" ? "è in difesa" : "è in linea o è il QB"})`); continue; }
      g.traccia = tracciaDaRoute(g, ALBERO_ROUTE[numeroRoute - 1]);
      Tracce.daAnimare = g.id;
      fatti.push(`**${g.etichetta}**: ${prima} → **${ALBERO_ROUTE[numeroRoute - 1].nome}**`);
    } else if (g.traccia) {
      delete g.traccia;
      fatti.push(`**${g.etichetta}**: traccia tolta`);
    } else {
      fatti.push(`${g.etichetta} non aveva una traccia`);
    }
  }
  ridisegna();
  salvaTraPoco();
  const nota = numeroRoute ? `\n\n💬 ${NOTE_ROUTE[numeroRoute]}` : "";
  return `Fatto!\n${fatti.join("\n")}\n(Ctrl+Z per tornare indietro)${nota}`;
}

/* ---------- Il taccuino delle idee (la futura memoria) ---------- */
function annotaIdeaMister(testo) {
  const idee = leggiMister("idee", []);
  const schema = typeof schemaCorrente !== "undefined" && schemaCorrente ? schemaCorrente.nome : "";
  idee.push({ testo: testo.trim(), quando: Date.now(), schema, playbook: playbookCorrente ? playbookCorrente.nome : "" });
  scriviMister("idee", idee);
  return `Annotato nel taccuino 📝 (${idee.length} ${idee.length === 1 ? "idea" : "idee"}).${schema ? `\nL'ho collegata allo schema «${schema}».` : ""}`;
}

function mostraIdeeMister() {
  const idee = leggiMister("idee", []);
  if (!idee.length) { rispostaMister("Il taccuino è vuoto. Scrivimi «idea: …» e la annoto."); return; }
  const righe = idee.slice(-15).map((i) => {
    const d = new Date(i.quando).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
    return `• ${i.testo}${i.schema ? ` (${i.schema})` : ""} — ${d}`;
  });
  rispostaMister(`📝 **Le tue idee** (${idee.length}):\n${righe.join("\n")}`);
}

/* ---------- Interruttore 🧢 ---------- */
function aggiungiInterruttoriMister() {
  document.querySelectorAll(".btn-tema:not(.btn-tema-intro)").forEach((tema) => {
    if (tema.previousElementSibling && tema.previousElementSibling.classList.contains("btn-mister")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-mister";
    b.textContent = "🧢";
    b.addEventListener("click", () => accendiMister(!Mister.attivo));
    tema.before(b);
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && Mister.aperto && !e.target.closest("#chat-mister")) chiudiChatMister();
});
addEventListener("resize", posizionaChatMister);
aggiungiInterruttoriMister();
accendiMister(Boolean(leggiLocale("playbook.mister-acceso")), { salva: false });
