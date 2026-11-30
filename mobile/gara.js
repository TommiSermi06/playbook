/* ==========================================================================
   GARA DAL VIVO (telefono, a bordo campo)
   --------------------------------------------------------------------------
   Nella schermata «Partita»: nuova partita, partite giocate, statistiche.
   Durante la gara:
   1. «Inizia un drive» → da dove parte la palla
   2. in alto la situazione (2° & 7 · propria 32), calcolata da sola
   3. tocchi lo schema chiamato (consigliati, call sheet della situazione,
      ricerca per numero) → yarde guadagnate, esito, giocatore → «Segna»
   4. down, distanza e posizione avanzano da soli (../partite.js)
   Tutto si salva sul telefono subito e online appena c'è rete.
   ========================================================================== */

const Gara = {
  partita: null,     // partita aperta
  gioco: null,       // { schema, indice } azione che si sta segnando o correggendo
  yarde: 0,
  esito: null,
  giocatore: null,
  driveModo: "drive", // "drive" | "situazione"
  tutteAzioni: false, // mostra tutte le azioni o solo le ultime
  scaricate: new Set(), // playbook già aggiornati da internet in questa sessione
};

const ESITI_PER_ID = Object.fromEntries(ESITI.map((e) => [e.id, e]));
const CATEGORIE_PASS = ["passaggio", "play-action", "screen"];

function dataBreve(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" });
}
const titoloPartita = (p) => (p.avversario ? `vs ${p.avversario}` : "Partita");
const partiteDelPb = () => (Stato.pb ? Partite.delPlaybook(Stato.pb.id) : []);
const schemiAttacco = () => ordinaComePlaybook(schemiDi(Stato.pb).filter((s) => s.lato === "attacco"), Stato.pb);
const segnoYarde = (y) => (y > 0 ? `+${y}` : String(y));

/* ==========================================================================
   1. Nella schermata «Partita»: le partite
   ========================================================================== */
function mostraPartiteGara() {
  const zona = $("#zona-partite");
  const box = $("#gruppo-partite");
  zona.hidden = Stato.vista || !Stato.pb;
  if (zona.hidden) return;
  box.innerHTML = "";
  const lista = partiteDelPb();
  const riga = (icona, titolo, sotto, azione, classe = "") => {
    const b = el("button", "riga toccabile riga-gara " + classe);
    b.type = "button";
    b.appendChild(el("span", "icona-gara", icona));
    const t = el("span", "riga-testi");
    t.appendChild(el("span", "riga-titolo", titolo));
    if (sotto) t.appendChild(el("span", "riga-sotto", sotto));
    b.appendChild(t);
    b.insertAdjacentHTML("beforeend", ICONA_FRECCIA);
    b.addEventListener("click", azione);
    box.appendChild(b);
    return b;
  };
  if (puoModificare(Stato.pb)) riga("▶︎", "Nuova partita", "Segna le azioni in gara", apriNuovaPartita, "accento");
  if (lista.length > 1) riga("📊", "Statistiche della stagione", `${lista.length} partite`, () => apriReport(null));
  for (const p of lista) {
    const r = Partite.rileggi(p);
    const st = Partite.statistiche([p]).tot;
    const sotto = [dataBreve(p.data), `${st.valide} giochi`, st.valide ? `riuscita ${Math.round(Partite.quota(st) * 100)}%` : ""].filter(Boolean).join(" · ");
    riga(p.chiusa ? "🏈" : "🔴", titoloPartita(p) + (p.chiusa ? "" : " · in corso"), sotto,
      () => (p.chiusa || !puoModificare(Stato.pb) ? apriReport(p) : apriGara(p)));
    void r;
  }
  if (!box.children.length) zona.hidden = true;

  // Le partite segnate da un altro telefono o dal computer
  if (!Gara.scaricate.has(Stato.pb.id) && Cloud.attivo) {
    Gara.scaricate.add(Stato.pb.id);
    Partite.scarica(Stato.pb.id).then(() => {
      if (pila[pila.length - 1] === "schermata-partita") mostraPartiteGara();
    }).catch(() => { Gara.scaricate.delete(Stato.pb.id); });
  }
}

function apriNuovaPartita() {
  $("#np-avversario").value = "";
  const oggi = new Date();
  $("#np-data").value = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, "0")}-${String(oggi.getDate()).padStart(2, "0")}`;
  apriFoglio("#foglio-nuova-partita");
}
$("#btn-crea-partita").addEventListener("click", () => {
  const p = Partite.nuova(Stato.pb, { avversario: $("#np-avversario").value, data: $("#np-data").value || null });
  chiudiFogli();
  apriGara(p);
  setTimeout(() => apriDrive("drive"), 380);
});

/* ==========================================================================
   2. La gara
   ========================================================================== */
function apriGara(p) {
  Gara.partita = p;
  Gara.tutteAzioni = false;
  $("#gara-cerca").value = "";
  vai("schermata-gara");
  mostraGara();
}

function mostraGara() {
  const p = Gara.partita;
  if (!p) return;
  const r = Partite.rileggi(p);
  $("#gara-barra-titolo").textContent = titoloPartita(p);
  $("#gara-avversario").textContent = [titoloPartita(p), dataBreve(p.data), `${r.giochi.length} azioni`].join(" · ");
  const s = r.stato;
  $("#gara-situazione").classList.toggle("ferma", !s);
  if (s) {
    $("#gara-down").textContent = Partite.testoSituazione(s);
    $("#gara-posizione").textContent = `${Partite.testoPosizione(s.yl)} · drive ${r.drive}`;
  } else {
    const fine = r.ultimoEvento ? Partite.FINE_DRIVE[r.ultimoEvento] : null;
    $("#gara-down").textContent = fine ? (r.ultimoEvento === "td" ? "Touchdown! 🏈" : fine) : "Pronti";
    $("#gara-posizione").textContent = "Quando riprendete palla, inizia il drive";
  }
  disegnaStriscia(s);
  $("#gara-comandi").hidden = !s;
  $("#btn-gara-drive").hidden = Boolean(s);
  $("#btn-gara-annulla").hidden = !p.azioni.length;
  mostraAzioni(r);
  mostraChiamate(s);
  aggiornaSalvataggio();
}

// Il campo in piccolo: dove è la palla e dove è il primo down
function disegnaStriscia(s) {
  const box = $("#gara-striscia");
  box.innerHTML = "";
  box.hidden = !s;
  if (!s) return;
  for (let y = 10; y < 100; y += 10) {
    const l = el("span", "striscia-linea" + (y === 50 ? " meta" : ""));
    l.style.left = y + "%";
    box.appendChild(l);
  }
  box.appendChild(el("span", "striscia-meta noi"));
  box.appendChild(el("span", "striscia-meta loro"));
  const primo = s.yl + s.distanza;
  if (primo < 100) {
    const l = el("span", "striscia-primo");
    l.style.left = primo + "%";
    box.appendChild(l);
  }
  const palla = el("span", "striscia-palla");
  palla.style.left = s.yl + "%";
  box.appendChild(palla);
}

function aggiornaSalvataggio() {
  const n = Partite.inAttesa();
  const t = $("#gara-salvataggio");
  if (!Cloud.attivo) t.textContent = "Salvato su questo telefono";
  else t.textContent = n ? "📴 Salvato sul telefono: lo mando online appena c'è rete" : "☁︎ Salvato online";
}

/* ---------- Le azioni già segnate ---------- */
function descriviAzione(a) {
  if (a.tipo === "drive") return { titolo: `Inizio drive · ${Partite.testoPosizione(a.yl)}`, sotto: "" };
  if (a.tipo === "situazione") return { titolo: `Situazione corretta: ${a.down}° & ${a.distanza}`, sotto: Partite.testoPosizione(a.yl) };
  if (a.tipo === "calcio") return { titolo: Partite.FINE_DRIVE[a.calcio] || "Calcio", sotto: "" };
  const e = ESITI_PER_ID[a.esito] || {};
  return { titolo: `${a.chiamata ? a.chiamata + " · " : ""}${a.nome || "Schema"}`, sotto: [e.icona ? `${e.icona} ${e.nome}` : "", e.zero ? "" : `${segnoYarde(a.yarde || 0)} yd`, a.giocatore ? `#${a.giocatore}` : ""].filter(Boolean).join(" · ") };
}

function mostraAzioni(r) {
  const p = Gara.partita;
  const box = $("#gara-azioni");
  box.innerHTML = "";
  const sitDi = new Map(r.giochi.map((g) => [g.azione, g]));
  const indici = p.azioni.map((a, i) => i).reverse();
  const mostrate = Gara.tutteAzioni ? indici : indici.slice(0, 4);
  $("#titolo-gara-azioni").hidden = !indici.length;
  box.hidden = !indici.length;
  for (const i of mostrate) {
    const a = p.azioni[i];
    const g = sitDi.get(a);
    const d = descriviAzione(a);
    const b = el("button", "riga toccabile riga-azione-gara " + (a.tipo === "gioco" ? "" : "di-servizio"));
    b.type = "button";
    if (g) {
      const ok = Partite.riuscito(g);
      b.appendChild(el("span", "sit-azione " + (ok === true ? "ok" : ok === false ? "no" : ""), Partite.testoSituazione(g.sit)));
    } else b.appendChild(el("span", "sit-azione vuota", "—"));
    const t = el("span", "riga-testi");
    t.appendChild(el("span", "riga-titolo", d.titolo));
    const sotto = [g ? Partite.testoPosizione(g.sit.yl) : "", d.sotto, g && g.evento === "td" ? "TOUCHDOWN" : g && g.evento === "primo-down" ? "primo down" : ""].filter(Boolean).join(" · ");
    if (sotto) t.appendChild(el("span", "riga-sotto", sotto));
    b.appendChild(t);
    if (a.tipo === "gioco") b.addEventListener("click", () => apriGioco({ indice: i }));
    else b.disabled = true;
    box.appendChild(b);
  }
  if (indici.length > 4) {
    const altro = el("button", "riga toccabile riga-altre", Gara.tutteAzioni ? "Mostra solo le ultime" : `Tutte le azioni (${indici.length})`);
    altro.type = "button";
    altro.addEventListener("click", () => { Gara.tutteAzioni = !Gara.tutteAzioni; mostraAzioni(Partite.rileggi(Gara.partita)); });
    box.appendChild(altro);
  }
}

/* ---------- Le chiamate: consigliate, della situazione, tutte ---------- */
function rigaChiamataGara(s, t) {
  const b = el("button", "riga riga-chiamata toccabile");
  b.type = "button";
  b.appendChild(el("span", "numero-chiamata", s.chiamata ? String(s.chiamata) : "–"));
  const testi = el("span", "riga-testi");
  testi.appendChild(el("span", "riga-titolo", s.nome || "Senza nome"));
  testi.appendChild(el("span", "riga-sotto", [nomeFormazione(s), typeof nomeCategoria === "function" ? nomeCategoria(s) : ""].filter(Boolean).join(" · ")));
  b.appendChild(testi);
  if (t && t.valide) {
    const q = Partite.quota(t);
    const badge = el("span", "badge-riuscita " + (q >= 0.55 ? "alto" : q >= 0.4 ? "medio" : "basso"));
    badge.appendChild(el("strong", null, `${t.riuscite}/${t.valide}`));
    badge.appendChild(el("small", null, `${(Math.round(Partite.media(t) * 10) / 10).toLocaleString("it-IT")} yd`));
    b.appendChild(badge);
  }
  b.addEventListener("click", () => apriGioco({ schema: s }));
  return b;
}

function sezioneChiamate(box, titolo, schemi, cons) {
  if (!schemi.length) return;
  box.appendChild(el("p", "titolo-sezione", titolo));
  const g = el("div", "gruppo");
  for (const s of schemi) g.appendChild(rigaChiamataGara(s, cons.get(s.id)));
  box.appendChild(g);
}

function mostraChiamate(stato) {
  const box = $("#gara-chiamate");
  const boxConsigli = $("#gara-consigli");
  box.innerHTML = "";
  boxConsigli.innerHTML = "";
  const schemi = schemiAttacco();
  const fasce = Partite.fasce(stato);
  const cons = stato ? Partite.consigli(partiteDelPb(), fasce) : new Map();
  const nomiFasce = fasce.map((f) => NOME_SITUAZIONE[f] || f).join(" · ");
  const q = $("#gara-cerca").value.trim().toLowerCase();
  if (q) {
    const trovati = schemi.filter((s) => String(s.chiamata || "") === q || (s.nome || "").toLowerCase().includes(q) || String(s.chiamata || "").startsWith(q));
    sezioneChiamate(box, `Risultati · ${trovati.length}`, trovati, cons);
    if (!trovati.length) box.appendChild(el("p", "vuoto", "Nessuno schema con questo numero o nome."));
    return;
  }
  // Consigliati: quelli che funzionano in questa situazione (in stagione)
  if (stato) {
    const migliori = schemi.filter((s) => cons.has(s.id) && cons.get(s.id).riuscite && Partite.quota(cons.get(s.id)) >= 0.5)
      .sort((a, b) => Partite.punteggio(cons.get(b.id)) - Partite.punteggio(cons.get(a.id)) || cons.get(b.id).valide - cons.get(a.id).valide)
      .slice(0, 3);
    sezioneChiamate(boxConsigli, `⭐ Funzionano in ${nomiFasce}`, migliori, cons);
  }
  // Il call sheet della situazione (le situazioni scelte dal coach), i migliori in cima
  const delCallSheet = schemi.filter((s) => (s.situazioni || []).some((x) => fasce.includes(x)))
    .sort((a, b) => (cons.has(b.id) ? Partite.punteggio(cons.get(b.id)) : 0.5) - (cons.has(a.id) ? Partite.punteggio(cons.get(a.id)) : 0.5));
  if (stato) sezioneChiamate(box, `Call sheet · ${nomiFasce}`, delCallSheet, cons);
  const resto = schemi.filter((s) => !delCallSheet.includes(s));
  sezioneChiamate(box, delCallSheet.length ? "Altri schemi" : "Schemi", resto, cons);
}
$("#gara-cerca").addEventListener("input", () => mostraChiamate(Partite.rileggi(Gara.partita).stato));

/* ==========================================================================
   3. Segnare (o correggere) un'azione
   ========================================================================== */
function apriGioco({ schema = null, indice = null }) {
  const p = Gara.partita;
  const r = Partite.rileggi(p);
  let sit, azione = null;
  if (indice != null) {
    azione = p.azioni[indice];
    const g = r.giochi.find((x) => x.azione === azione);
    sit = g ? g.sit : null;
    schema = schemiDi(Stato.pb).find((s) => s.id === azione.schema) || { id: azione.schema, nome: azione.nome, chiamata: azione.chiamata, categoria: azione.categoria };
  } else {
    sit = r.stato;
    if (!sit) { avviso("Prima inizia il drive: da dove parte la palla?"); apriDrive("drive"); return; }
  }
  Gara.gioco = { schema, indice, sit };
  Gara.yarde = azione ? azione.yarde || 0 : 0;
  Gara.esito = azione ? azione.esito : schema.categoria === "corsa" ? "corsa" : CATEGORIE_PASS.includes(schema.categoria) ? "completo" : null;
  Gara.giocatore = azione ? azione.giocatore || null : null;
  $("#gioco-titolo").textContent = `${schema.chiamata ? schema.chiamata + " · " : ""}${schema.nome || "Schema"}`;
  $("#gioco-situazione").textContent = sit ? `${Partite.testoSituazione(sit)} · ${Partite.testoPosizione(sit.yl)}` : "";
  $("#btn-gioco-elimina").hidden = indice == null;
  $("#btn-gioco-segna").textContent = indice == null ? "Segna" : "Salva";
  $("#btn-gioco-segna-giu").textContent = indice == null ? "Segna" : "Salva la correzione";
  disegnaTastierino();
  disegnaEsiti();
  disegnaGiocatori();
  aggiornaGioco();
  apriFoglio("#foglio-gioco");
}

function disegnaTastierino() {
  const box = $("#gioco-tastierino");
  box.innerHTML = "";
  for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "±", "0", "⌫"]) {
    const b = el("button", "tasto toccabile" + (k === "±" || k === "⌫" ? " servizio" : ""), k === "±" ? "+/−" : k);
    b.type = "button";
    b.addEventListener("click", () => premiTasto(k));
    box.appendChild(b);
  }
}
function premiTasto(k) {
  if ((ESITI_PER_ID[Gara.esito] || {}).zero) Gara.esito = null; // si scrivono yarde: non è più «incompleto»
  const neg = Gara.yarde < 0 || Object.is(Gara.yarde, -0);
  let n = Math.abs(Gara.yarde);
  if (k === "±") { Gara.yarde = neg ? n : -n || -0; }
  else if (k === "⌫") { n = Math.floor(n / 10); Gara.yarde = neg ? -n || -0 : n; }
  else { n = n * 10 + Number(k); if (n > 99) n = Number(k); Gara.yarde = neg ? -n : n; }
  disegnaEsiti();
  aggiornaGioco();
}

function disegnaEsiti() {
  const box = $("#gioco-esiti");
  box.innerHTML = "";
  for (const e of ESITI) {
    const b = el("button", "pillola toccabile" + (Gara.esito === e.id ? " attiva" : ""), `${e.icona} ${e.nome}`);
    b.type = "button";
    b.addEventListener("click", () => {
      Gara.esito = e.id;
      if (e.zero) Gara.yarde = 0;
      disegnaEsiti();
      aggiornaGioco();
    });
    box.appendChild(b);
  }
}

function disegnaGiocatori() {
  const box = $("#gioco-giocatori");
  box.innerHTML = "";
  const rosa = rosaDaSchemi(schemiDi(Stato.pb)).filter((r) => r.numero)
    .sort((a, b) => Number(a.numero) - Number(b.numero));
  const numeri = rosa.map((r) => String(r.numero));
  if (Gara.giocatore && !numeri.includes(String(Gara.giocatore))) rosa.push({ numero: Gara.giocatore, nome: "" });
  for (const r of rosa) {
    const n = String(r.numero);
    const b = el("button", "pillola toccabile" + (String(Gara.giocatore) === n ? " attiva" : ""), `#${n}${r.nome ? " " + r.nome : ""}`);
    b.type = "button";
    b.addEventListener("click", () => { Gara.giocatore = String(Gara.giocatore) === n ? null : n; disegnaGiocatori(); });
    box.appendChild(b);
  }
  const altro = el("button", "pillola toccabile tratteggiata", rosa.length ? "Altro #…" : "Scrivi il numero…");
  altro.type = "button";
  altro.addEventListener("click", () => {
    const v = (prompt("Numero di maglia del giocatore") || "").replace(/\D/g, "").slice(0, 3);
    if (v) { Gara.giocatore = v; disegnaGiocatori(); }
  });
  box.appendChild(altro);
}

function aggiornaGioco() {
  const e = ESITI_PER_ID[Gara.esito] || {};
  const y = e.zero ? 0 : Gara.yarde;
  const num = $("#gioco-yarde");
  num.textContent = Object.is(y, -0) ? "−0" : y > 0 ? `+${y}` : y < 0 ? `−${Math.abs(y)}` : "0";
  num.classList.toggle("negativo", y < 0 || Object.is(y, -0));
  num.classList.toggle("spento", Boolean(e.zero));
  const sit = Gara.gioco && Gara.gioco.sit;
  let dopo = "";
  if (sit && Gara.esito) {
    const r = Partite.avanza(sit, y || 0, Gara.esito);
    dopo = r.evento === "td" ? "🏈 Touchdown!"
      : r.evento === "palla-persa" ? "Palla persa"
      : r.evento === "downs" ? "Palla persa sui down"
      : r.evento === "safety" ? "Safety"
      : `${r.evento === "primo-down" ? "Primo down! " : ""}→ ${Partite.testoSituazione(r.stato)} · ${Partite.testoPosizione(r.stato.yl)}`;
  } else if (!Gara.esito) dopo = "Scegli l'esito qui sotto";
  $("#gioco-dopo").textContent = dopo;
}

function segnaGioco() {
  if (!Gara.esito) { avviso("Scegli l'esito dell'azione"); return; }
  const p = Gara.partita;
  const { schema, indice } = Gara.gioco;
  const e = ESITI_PER_ID[Gara.esito];
  const dati = {
    tipo: "gioco", schema: schema.id || null, nome: schema.nome || "Schema", chiamata: schema.chiamata || null,
    formazione: schema.formazione != null ? nomeFormazione(schema) : (indice != null ? p.azioni[indice].formazione : ""),
    categoria: schema.categoria || null, yarde: e.zero ? 0 : (Gara.yarde || 0), esito: Gara.esito,
    giocatore: Gara.giocatore || null,
  };
  if (indice != null) p.azioni[indice] = { ...p.azioni[indice], ...dati };
  else p.azioni.push({ ...dati, ora: Date.now() });
  Partite.salva(p);
  chiudiFogli();
  const r = Partite.rileggi(p);
  if (indice == null) {
    const ev = r.giochi[r.giochi.length - 1].evento;
    avviso(ev === "td" ? "🏈 Touchdown!" : ev === "primo-down" ? "Primo down!" : ev === "palla-persa" ? "Palla persa" : ev === "downs" ? "Palla persa sui down" : ev === "safety" ? "Safety" : "Segnato");
  } else avviso("Azione corretta: la partita è stata ricalcolata");
  $("#gara-cerca").value = "";
  mostraGara();
  $("#schermata-gara").scrollTo({ top: 0, behavior: "smooth" });
}
$("#btn-gioco-segna").addEventListener("click", segnaGioco);
$("#btn-gioco-segna-giu").addEventListener("click", segnaGioco);
$("#btn-gioco-elimina").addEventListener("click", () => {
  const { indice } = Gara.gioco;
  if (indice == null || !confirm("Eliminare questa azione? Le successive vengono ricalcolate.")) return;
  Gara.partita.azioni.splice(indice, 1);
  Partite.salva(Gara.partita);
  chiudiFogli();
  mostraGara();
  avviso("Azione eliminata");
});

/* ==========================================================================
   4. Drive, situazione a mano, calci, annulla, fine partita
   ========================================================================== */
function apriDrive(modo) {
  Gara.driveModo = modo;
  const s = modo === "situazione" ? Partite.rileggi(Gara.partita).stato : null;
  $("#drive-titolo").textContent = modo === "situazione" ? "Correggi la situazione" : "Inizia un drive";
  $("#drive-giu").hidden = modo !== "situazione";
  const yl = s ? s.yl : 25;
  impostaSegmentato($("#drive-meta"), yl > 50 ? "loro" : "propria");
  $("#drive-yl").value = yl > 50 ? 100 - yl : yl;
  if (s) {
    impostaSegmentato($("#drive-down"), String(s.down));
    $("#drive-distanza").value = s.distanza;
  }
  const veloci = $("#drive-veloci");
  veloci.innerHTML = "";
  if (modo === "drive") {
    for (const [testo, v] of [["Propria 20", 20], ["Propria 25", 25], ["Propria 30", 30], ["Propria 35", 35], ["Metà campo", 50], ["Loro 40", 60]]) {
      const b = el("button", "pillola toccabile", testo);
      b.type = "button";
      b.addEventListener("click", () => { confermaDrive(v); });
      veloci.appendChild(b);
    }
  }
  apriFoglio("#foglio-drive");
}
for (const id of ["#drive-meta", "#drive-down"]) {
  $(id).querySelectorAll("button").forEach((b) => b.addEventListener("click", () => impostaSegmentato($(id), b.dataset.valore)));
}
function ylDalFoglio() {
  const n = Math.max(1, Math.min(50, Math.round(Number($("#drive-yl").value) || 0)));
  const loro = $("#drive-meta").querySelector(".attivo") && $("#drive-meta").querySelector(".attivo").dataset.valore === "loro";
  return loro ? 100 - n : n;
}
function confermaDrive(yl = ylDalFoglio()) {
  const p = Gara.partita;
  if (Gara.driveModo === "situazione") {
    const down = Number(($("#drive-down").querySelector(".attivo") || {}).dataset?.valore || 1);
    const distanza = Math.max(1, Math.min(99, Math.round(Number($("#drive-distanza").value) || 10)));
    p.azioni.push({ tipo: "situazione", down, distanza: Math.min(distanza, 100 - yl), yl, ora: Date.now() });
  } else p.azioni.push({ tipo: "drive", yl, ora: Date.now() });
  Partite.salva(p);
  chiudiFogli();
  mostraGara();
}
$("#btn-drive-ok").addEventListener("click", () => confermaDrive());
$("#btn-gara-drive").addEventListener("click", () => apriDrive("drive"));
$("#gara-situazione").addEventListener("click", () => {
  if (Partite.rileggi(Gara.partita).stato) apriDrive("situazione");
  else apriDrive("drive");
});

$("#btn-gara-calcio").addEventListener("click", () => {
  const box = $("#calcio-scelte");
  box.innerHTML = "";
  for (const [id, testo] of [["punt", "🦶 Punt"], ["fg-ok", "✅ Field goal segnato"], ["fg-no", "❌ Field goal sbagliato"]]) {
    const b = el("button", "riga toccabile", testo);
    b.type = "button";
    b.addEventListener("click", () => {
      Gara.partita.azioni.push({ tipo: "calcio", calcio: id, ora: Date.now() });
      Partite.salva(Gara.partita);
      chiudiFogli();
      mostraGara();
    });
    box.appendChild(b);
  }
  apriFoglio("#foglio-calcio");
});

$("#btn-gara-annulla").addEventListener("click", () => {
  const p = Gara.partita;
  const a = p.azioni.pop();
  if (!a) return;
  Partite.salva(p);
  mostraGara();
  avviso(`Annullata: ${descriviAzione(a).titolo}`);
});

$("#btn-gara-fine").addEventListener("click", () => {
  const p = Gara.partita;
  p.chiusa = true;
  Partite.salva(p);
  apriReport(p, { sostituisci: true });
});
$("#btn-gara-report").addEventListener("click", () => apriReport(Gara.partita));

/* ==========================================================================
   5. Report (una partita o tutta la stagione)
   ========================================================================== */
let reportAperto = null;
function apriReport(p, { sostituisci = false } = {}) {
  reportAperto = p;
  vai("schermata-report", { sostituisci });
  mostraReport();
}
function mostraReport() {
  const p = reportAperto;
  const lista = p ? [p] : partiteDelPb();
  $("#report-barra-titolo").textContent = p ? titoloPartita(p) : "Stagione";
  $("#report-titolo").textContent = p ? titoloPartita(p) : "Stagione";
  $("#report-sotto").textContent = p ? `${dataBreve(p.data)}${p.chiusa ? "" : " · in corso"}` : `${lista.length} partite · ${Stato.pb.nome}`;
  Partite.report($("#report-corpo"), lista, { drive: Boolean(p), rosa: rosaDaSchemi(schemiDi(Stato.pb)) });
  const azioni = $("#report-azioni");
  azioni.innerHTML = "";
  if (p && puoModificare(Stato.pb)) {
    const riapri = el("button", "btn-pieno", p.chiusa ? "Riapri e continua a segnare" : "Torna alla partita");
    riapri.type = "button";
    riapri.addEventListener("click", () => {
      p.chiusa = false;
      Partite.salva(p);
      if (pila.includes("schermata-gara")) history.back();
      else { Gara.partita = p; vai("schermata-gara", { sostituisci: true }); mostraGara(); }
    });
    azioni.appendChild(riapri);
    if (!Stato.pb.proprietario) {
      const via = el("button", "btn-testo rosso", "Elimina la partita");
      via.type = "button";
      via.addEventListener("click", async () => {
        if (!confirm(`Eliminare «${titoloPartita(p)}» e tutte le sue azioni? Non si può annullare.`)) return;
        try { await Partite.elimina(p.id); } catch (errore) { avviso(errore.message); return; }
        avviso("Partita eliminata");
        while (pila.length > 1 && pila[pila.length - 1] !== "schermata-partita") indietro();
        history.replaceState({ schermata: pila[pila.length - 1] }, "");
        mostraPartita();
      });
      azioni.appendChild(via);
    }
  }
}

/* ---------- Tornando indietro: si ridisegna la schermata che ricompare ---------- */
function dopoIndietroGara(ora) {
  if (ora === "schermata-gara") mostraGara();
  if (ora === "schermata-partita") mostraPartita();
}

window.addEventListener("online", () => Partite.inviaInAttesa());
Partite.quandoInviato(() => { if (pila[pila.length - 1] === "schermata-gara") aggiornaSalvataggio(); });
