/* ==========================================================================
   QUIZ DEL PLAYBOOK (computer e telefono)
   --------------------------------------------------------------------------
   I giocatori, dal link condiviso, si mettono alla prova sul playbook:
   - «Come si chiama questo schema?»  → vedono lo schema, scelgono il nome
   - «Che cosa fa X in Mesh?»         → la sua traccia è nascosta, scelgono
                                        il nome della route (Slant, Post…)
   Le domande nascono da sole dagli schemi: il coach non scrive niente.
   A fine quiz il risultato va al coach (supabase/quiz.sql), che vede chi ha
   studiato e gli schemi sbagliati più spesso.

   Uso: Quiz.apri({ schemi, playbook, codice, coach })
     - codice: il codice del link condiviso (se c'è, il risultato si salva)
     - coach:  true → si apre sui risultati della squadra, con «Prova il quiz»
   ========================================================================== */

const Quiz = (() => {
  const DOMANDE_PER_QUIZ = 10;
  const CHIAVE_GIOCATORE = "playbook.quiz.giocatore";
  const NS = "http://www.w3.org/2000/svg";
  let q = null; // il quiz aperto

  /* ---------- Piccoli aiuti ---------- */
  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function bottone(testo, classe, azione) {
    const b = el("button", classe, testo);
    b.type = "button";
    b.addEventListener("click", azione);
    return b;
  }
  function mescola(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const pulito = (t) => String(t || "").trim();
  const chiave = (t) => pulito(t).toLowerCase();
  function leggi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* niente */ } }

  /* ---------- Le domande ---------- */
  const usabile = (s) => s && !s.bozza && Array.isArray(s.giocatori);

  // Schemi con un nome che non si ripete (con due «Mesh» la domanda sarebbe ambigua)
  function schemiConNome(schemi) {
    const conti = new Map();
    for (const s of schemi) conti.set(chiave(s.nome), (conti.get(chiave(s.nome)) || 0) + 1);
    return schemi.filter((s) => pulito(s.nome) && conti.get(chiave(s.nome)) === 1);
  }

  /* ---------- Riconoscere una route dalla forma ----------
     Le tracce disegnate a mano o importate (es. da Playmaker) non hanno un
     nome: lo ricaviamo dal disegno, ma SOLO quando la forma è chiara
     (meglio nessuna domanda che insegnare un nome sbagliato).
     Coordinate in yarde: «dentro» = verso la palla, «su» = verso la difesa. */
  const NOMI_GENERICI = /^(a mano|da playmaker|traccia|route)$/i;

  function semplifica(punti, tolleranza) {
    // Ramer–Douglas–Peucker: tiene solo i punti dove la route «gira»
    if (punti.length < 3) return punti;
    const [a, b] = [punti[0], punti[punti.length - 1]];
    const lx = b.x - a.x, ly = b.y - a.y, l = Math.hypot(lx, ly) || 1e-9;
    let max = 0, dove = 0;
    for (let i = 1; i < punti.length - 1; i++) {
      const d = Math.abs((punti[i].x - a.x) * ly - (punti[i].y - a.y) * lx) / l;
      if (d > max) { max = d; dove = i; }
    }
    if (max <= tolleranza) return [a, b];
    return [...semplifica(punti.slice(0, dove + 1), tolleranza).slice(0, -1), ...semplifica(punti.slice(dove), tolleranza)];
  }

  function riconosciRoute(schema, g) {
    const t = g.traccia;
    if (!t || t.tipo !== "route" || (t.rami || []).length || !(t.punti || []).length) return null;
    const palla = typeof posizionePalla === "function" ? posizionePalla(schema) : null;
    const xPalla = palla ? palla.x : LARGHEZZA_CAMPO / 2;
    if (Math.abs(g.x - xPalla) < 1.5) return null; // allineato sulla palla: dentro/fuori non si capisce
    const verso = g.x < xPalla ? 1 : -1; // +x = verso dentro
    const dalBackfield = g.y < -2.5; // running back, fullback, QB: solo flat e wheel
    let punti = [{ x: 0, y: 0 }, ...t.punti.map((p) => ({ x: p.dx * verso, y: p.dy }))];
    punti = punti.filter((p, i) => i === 0 || Math.hypot(p.x - punti[i - 1].x, p.y - punti[i - 1].y) > 0.3);
    const tratti = semplifica(punti, 0.9);
    // Via i «riccioli» finali minuscoli (sotto 1 yarda)
    while (tratti.length > 2) {
      const [p, q] = tratti.slice(-2);
      if (Math.hypot(q.x - p.x, q.y - p.y) >= 1) break;
      tratti.pop();
    }
    const fine = tratti[tratti.length - 1];
    if (Math.hypot(fine.x, fine.y) < 3) return null;

    if (tratti.length === 2) {
      // Una linea sola
      const { x, y } = fine;
      if (dalBackfield) return x < -3 && y <= 3 && y >= -2 ? "Flat" : null;
      if (y >= 10 && Math.abs(x) <= y * 0.3) return "Fly";
      if (y >= 2 && x > 1.5 && y >= x * 0.5 && y <= x * 2.5 && y <= 10) return "Slant";
      if (x < -3 && y <= 3 && y >= -2) return "Flat";
      return null;
    }
    if (tratti.length > 3) return null; // doppie finte (corner-post, sluggo…): non le indoviniamo

    const [, b] = tratti;     // dove gira
    const ax = fine.x - b.x, ay = fine.y - b.y; // l'ultimo tratto
    const stelo = b.y;
    // Partenza laterale verso fuori, poi su: wheel (tipica del running back)
    if (b.x < -2.5 && Math.abs(b.y) <= Math.abs(b.x) * 0.6 && ay >= 6 && Math.abs(ax) <= ay * 0.4) return "Wheel";
    if (dalBackfield) return null;
    // Per le altre lo stelo deve salire quasi dritto
    if (stelo < 1.5 || Math.abs(b.x) > stelo * 0.45) return null;
    const lungo = Math.hypot(ax, ay);
    if (lungo < 0.8) return null;
    if (ay < -0.4 && Math.abs(ay) >= Math.abs(ax) * 0.4 && lungo <= 5) {
      // Torna verso la linea: hitch (corta), curl (dentro), comeback (fuori)
      if (stelo <= 7.5) return "Hitch";
      return ax >= 0 ? "Curl" : "Comeback";
    }
    const pendenza = ay / Math.max(Math.abs(ax), 1e-9);
    if (pendenza > 0.25 && pendenza < 0.45) return null; // a metà tra un taglio piatto e una diagonale
    if (Math.abs(ay) <= Math.abs(ax) * 0.25) {
      // Taglio in orizzontale
      if (ax > 0) return stelo <= 4 ? "Drag" : "In";
      return stelo <= 3 ? "Flat" : "Out";
    }
    if (ay > 0) {
      if (Math.abs(ax) <= ay * 0.25) return stelo >= 3 ? null : "Fly"; // sale ancora dritto: non è un taglio
      if (stelo <= 3.5) return ax > 0 ? "Slant" : null;
      return ax > 0 ? "Post" : "Corner";
    }
    return null;
  }

  // Le tracce con un nome (scritto o riconosciuto dalla forma); niente blocchi
  function tracceConNome(schemi) {
    const out = [];
    for (const s of schemi) {
      (s.giocatori || []).forEach((g, indice) => {
        const t = g.traccia;
        if (!t || t.tipo === "blocco" || !(t.punti || []).length) return;
        let nome = pulito(t.nome);
        if (!nome || NOMI_GENERICI.test(nome)) nome = conCampoDi(s, () => riconosciRoute(s, g));
        if (!nome) return;
        out.push({ schema: s, indice, g, nome, tipo: t.tipo || "route" });
      });
    }
    return out;
  }

  // I nomi tra cui scegliere, della stessa famiglia della risposta giusta
  function famiglia(tipo) {
    if (tipo === "qb") return "qb";
    if (tipo === "zona" || tipo === "blitz" || tipo === "uomo") return "difesa";
    if (["copertura", "calcio", "ritorno", "rush"].includes(tipo)) return "speciali";
    return "route";
  }
  function nomiPronti(fam) {
    const nomi = (lista) => (typeof lista !== "undefined" && Array.isArray(lista) ? lista.map((x) => x.nome) : []);
    if (fam === "route") return typeof ALBERO_ROUTE !== "undefined" ? nomi(ALBERO_ROUTE) : [];
    if (fam === "qb") return typeof MOVIMENTI_QB !== "undefined" ? nomi(MOVIMENTI_QB) : [];
    if (fam === "difesa") return typeof TRACCE_DIFESA !== "undefined" ? nomi(TRACCE_DIFESA) : [];
    if (fam === "speciali") return typeof TRACCE_SPECIALI !== "undefined"
      ? Object.values(TRACCE_SPECIALI).flat().filter((t) => t.tipo !== "blocco").map((t) => t.nome) : [];
    return [];
  }

  // Nomi che indicano (quasi) la stessa route: mai insieme tra le risposte
  const SINONIMI = [
    ["drag", "in", "dig", "cross", "shallow", "square in"],
    ["fly", "go", "fade", "streak", "seam", "vertical"],
    ["hitch", "stop", "quick hitch"],
    ["out", "square out", "speed out"],
    ["flat", "swing", "arrow"],
  ];
  function gruppo(nome) {
    const k = chiave(nome);
    const i = SINONIMI.findIndex((g) => g.includes(k));
    return i < 0 ? k : "g" + i;
  }

  function scegliAltre(giusta, candidati, quante = 3) {
    const viste = new Set([chiave(giusta), gruppo(giusta)]);
    const out = [];
    for (const c of candidati) {
      const k = chiave(c);
      if (!k || viste.has(k) || viste.has(gruppo(c))) continue;
      viste.add(gruppo(c));
      viste.add(k);
      out.push(pulito(c));
      if (out.length === quante) break;
    }
    return out;
  }

  function domandaSchema(s, tutti) {
    // Prima gli schemi più simili (stesso lato e formazione): la domanda è più vera
    const altri = tutti.filter((x) => x !== s);
    const stessaFormazione = mescola(altri.filter((x) => x.lato === s.lato && x.formazione === s.formazione));
    const stessoLato = mescola(altri.filter((x) => x.lato === s.lato));
    const altre = scegliAltre(s.nome, [...stessaFormazione, ...stessoLato, ...mescola(altri)].map((x) => x.nome));
    if (!altre.length) return null;
    return { tipo: "schema", schema: s, giusta: pulito(s.nome), opzioni: mescola([pulito(s.nome), ...altre]) };
  }

  function domandaRoute(t, tutte) {
    const fam = famiglia(t.tipo);
    const delPlaybook = mescola(tutte.filter((x) => famiglia(x.tipo) === fam).map((x) => x.nome));
    const altre = scegliAltre(t.nome, [...delPlaybook, ...mescola(nomiPronti(fam))]);
    if (!altre.length) return null;
    return { tipo: "route", schema: t.schema, indice: t.indice, g: t.g, giusta: t.nome, opzioni: mescola([t.nome, ...altre]) };
  }

  // Il giocatore che fa il quiz: le route del suo numero o del suo ruolo vengono prima
  function eMio(g, prof) {
    if (!prof) return false;
    if (prof.numero && g.numero && String(g.numero) === String(prof.numero)) return true;
    return Boolean(prof.ruolo) && g.etichetta === prof.ruolo;
  }

  function preparaDomande(schemi, tipo, prof) {
    const conNome = schemiConNome(schemi);
    const tracce = tracceConNome(schemi);
    let suSchemi = [], suRoute = [];
    if (tipo !== "route") suSchemi = mescola(conNome).map((s) => domandaSchema(s, conNome)).filter(Boolean);
    if (tipo !== "schemi") {
      const mie = mescola(tracce.filter((t) => eMio(t.g, prof)));
      const altre = mescola(tracce.filter((t) => !eMio(t.g, prof)));
      // Non più di una domanda per giocatore e schema, e al massimo due per schema
      // Se il nome dello schema contiene già la risposta («GOLD HITCH» → Hitch) è troppo facile: in fondo
      const facile = (t) => chiave(t.schema.nome).split(/[^a-zà-ù0-9]+/).includes(chiave(t.nome));
      const coda = [...mie.filter((t) => !facile(t)), ...mie.filter(facile), ...altre.filter((t) => !facile(t)), ...altre.filter(facile)];
      const perSchema = new Map();
      for (const t of coda) {
        const n = perSchema.get(t.schema.id) || 0;
        if (n >= 2) continue;
        const d = domandaRoute(t, tracce);
        if (!d) continue;
        perSchema.set(t.schema.id, n + 1);
        suRoute.push(d);
      }
      // Con un ruolo scelto, prima le sue (già in testa), poi le altre per arrivare a 10
    }
    let scelte;
    if (tipo === "schemi") scelte = suSchemi.slice(0, DOMANDE_PER_QUIZ);
    else if (tipo === "route") scelte = suRoute.slice(0, DOMANDE_PER_QUIZ);
    else {
      // Misto: metà e metà (se un tipo non basta, l'altro riempie)
      const metà = Math.ceil(DOMANDE_PER_QUIZ / 2);
      const r = suRoute.slice(0, Math.max(metà, DOMANDE_PER_QUIZ - suSchemi.length));
      const s = suSchemi.slice(0, DOMANDE_PER_QUIZ - r.length);
      scelte = mescola([...r, ...s]);
    }
    return scelte;
  }

  function quanteDomande(schemi) {
    return {
      schemi: schemiConNome(schemi).length >= 2 ? schemiConNome(schemi).length : 0,
      route: tracceConNome(schemi).length,
    };
  }

  // I ruoli che hanno almeno una route con un nome (per il menu «Il tuo ruolo»)
  function ruoliDisponibili(schemi) {
    const conti = new Map();
    for (const t of tracceConNome(schemi)) {
      const r = pulito(t.g.etichetta);
      if (r) conti.set(r, (conti.get(r) || 0) + 1);
    }
    return [...conti.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r);
  }

  /* ---------- Il campo ---------- */
  function nomeGiocatore(g) {
    const parti = [pulito(g.etichetta)];
    if (g.numero) parti.push(`#${g.numero}`);
    if (g.nome) parti.push(g.nome);
    return parti.filter(Boolean).join(" ");
  }

  function disegna(svg, d, mostraTraccia) {
    const copia = JSON.parse(JSON.stringify(d.schema));
    if (d.tipo === "route" && !mostraTraccia) copia.giocatori[d.indice].traccia = null;
    disegnaCampo(svg, copia, { miniatura: true });
    conCampoDi(d.schema, () => {
      inquadra(svg, d.schema);
      if (d.tipo !== "route") return;
      const g = d.schema.giocatori[d.indice];
      const anello = document.createElementNS(NS, "circle");
      anello.setAttribute("cx", g.x);
      anello.setAttribute("cy", yDisegno(g.y));
      anello.setAttribute("r", RAGGIO_GIOCATORE * 1.85);
      anello.setAttribute("class", "quiz-anello");
      svg.appendChild(anello);
    });
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  }

  // Inquadra giocatori e tracce (anche quella nascosta: il campo non «salta» dopo)
  function inquadra(svg, schema) {
    const xs = [], ys = [];
    for (const g of schema.giocatori || []) {
      xs.push(g.x); ys.push(g.y);
      const t = g.traccia;
      if (!t) continue;
      for (const p of [...(t.punti || []), ...(t.rami || []).flatMap((r) => r.punti || [])]) {
        xs.push(g.x + p.dx); ys.push(g.y + p.dy);
      }
    }
    if (!xs.length) return;
    const margine = 3;
    const rapporto = 1.5; // largo come lo schermo del quiz
    let x0 = Math.min(...xs) - margine, x1 = Math.max(...xs) + margine;
    let y0 = Math.min(...ys) - margine, y1 = Math.max(...ys) + margine;
    let w = x1 - x0, h = y1 - y0;
    if (w / h < rapporto) { const nw = h * rapporto; x0 -= (nw - w) / 2; w = nw; }
    else { const nh = w / rapporto; y0 -= (nh - h) / 2; h = nh; }
    w = Math.min(w, LARGHEZZA_CAMPO);
    x0 = Math.max(0, Math.min(x0, LARGHEZZA_CAMPO - w));
    h = Math.min(h, ALTEZZA_CAMPO);
    const alto = Math.min(YARDE_AVANTI, Math.max(y0 + h, -YARDE_DIETRO + h));
    svg.setAttribute("viewBox", `${x0.toFixed(2)} ${yDisegno(alto).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  }

  /* ---------- La finestra ---------- */
  function finestra() {
    let velo = document.getElementById("quiz");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "quiz";
      velo.hidden = true;
      velo.appendChild(el("div", "quiz-foglio"));
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.body.appendChild(velo);
      document.addEventListener("keydown", tasti, true);
    }
    return velo;
  }

  function pagina(titolo) {
    const foglio = finestra().querySelector(".quiz-foglio");
    foglio.innerHTML = "";
    const testa = el("div", "quiz-testa");
    testa.appendChild(el("h2", "quiz-titolo", titolo));
    const x = bottone("✕", "quiz-chiudi", chiudi);
    x.setAttribute("aria-label", "Chiudi");
    testa.appendChild(x);
    foglio.appendChild(testa);
    const corpo = el("div", "quiz-corpo");
    foglio.appendChild(corpo);
    return corpo;
  }

  function apri(opzioni) {
    q = {
      schemi: (opzioni.schemi || []).filter(usabile),
      playbook: opzioni.playbook || null,
      codice: opzioni.codice || null,
      coach: Boolean(opzioni.coach),
      tipo: "misto",
    };
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    if (q.coach) mostraRisultati();
    else mostraInizio();
  }

  function chiudi() {
    const velo = document.getElementById("quiz");
    if (!velo || velo.hidden) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
    q = null;
  }

  const aperto = () => Boolean(q) && !document.getElementById("quiz").hidden;

  function tasti(e) {
    if (!aperto()) return;
    e.stopPropagation(); // le scorciatoie dell'app (N, 1–9, Ctrl+Z…) restano ferme durante il quiz
    const inCampo = /INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudi(); return; }
    if (inCampo) return;
    if (q.domande && q.corrente != null) {
      if (!q.risposto && /^[1-4]$/.test(e.key)) {
        const b = document.querySelectorAll("#quiz .quiz-opzione")[Number(e.key) - 1];
        if (b) { e.preventDefault(); e.stopPropagation(); b.click(); }
      } else if (q.risposto && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault(); e.stopPropagation();
        avanti();
      }
    }
  }

  /* ---------- 1. Inizio: chi sei e che quiz vuoi ---------- */
  function mostraInizio() {
    q.domande = null; q.corrente = null;
    const corpo = pagina("🎯 Quiz del playbook");
    const quante = quanteDomande(q.schemi);
    if (!quante.schemi && !quante.route) {
      corpo.appendChild(el("p", "quiz-testo",
        "In questo playbook non ci sono ancora abbastanza schemi con un nome (almeno 2) o route con un nome per fare il quiz."));
      return;
    }
    const prof = leggi(CHIAVE_GIOCATORE) || {};
    corpo.appendChild(el("p", "quiz-testo", q.coach
      ? "Prova il quiz come lo vedono i giocatori (il tuo risultato non viene salvato)."
      : `Rispondi a ${DOMANDE_PER_QUIZ} domande sugli schemi${q.playbook ? ` di «${q.playbook.nome}»` : ""}. Alla fine il risultato arriva al coach.`));

    const modulo = el("form", "quiz-modulo");
    const campo = (etichetta, input) => {
      const l = el("label", "quiz-campo");
      l.appendChild(el("span", null, etichetta));
      l.appendChild(input);
      return l;
    };
    const nome = el("input");
    nome.maxLength = 40; nome.autocomplete = "name"; nome.placeholder = "Nome e cognome";
    nome.value = prof.nome || "";
    const numero = el("input");
    numero.maxLength = 3; numero.inputMode = "numeric"; numero.placeholder = "es. 11";
    numero.value = prof.numero || "";
    const ruolo = el("select");
    ruolo.add(new Option("Tutti i ruoli", ""));
    for (const r of ruoliDisponibili(q.schemi)) ruolo.add(new Option(r, r));
    ruolo.value = [...ruolo.options].some((o) => o.value === prof.ruolo) ? prof.ruolo : "";
    if (!q.coach) {
      modulo.appendChild(campo("Come ti chiami?", nome));
      const riga = el("div", "quiz-riga");
      riga.appendChild(campo("Numero", numero));
      riga.appendChild(campo("Il tuo ruolo", ruolo));
      modulo.appendChild(riga);
    } else {
      modulo.appendChild(campo("Ruolo (domande sulle route di…)", ruolo));
    }

    // Tipo di quiz
    const tipi = [["misto", "Misto"], ["schemi", "Nomi degli schemi"], ["route", "Route"]]
      .filter(([v]) => v === "misto" ? quante.schemi && quante.route : quante[v]);
    if (!tipi.some(([v]) => v === q.tipo)) q.tipo = tipi[0][0];
    if (tipi.length > 1) {
      const scelta = el("div", "quiz-segmenti");
      for (const [valore, testo] of tipi) {
        const b = bottone(testo, "quiz-segmento" + (q.tipo === valore ? " attivo" : ""), () => {
          q.tipo = valore;
          scelta.querySelectorAll(".quiz-segmento").forEach((x) => x.classList.toggle("attivo", x === b));
        });
        scelta.appendChild(b);
      }
      modulo.appendChild(campo("Domande", scelta));
    }

    const errore = el("p", "quiz-errore");
    modulo.appendChild(errore);
    const azioni = el("div", "quiz-azioni");
    if (q.coach) azioni.appendChild(bottone("← Risultati", "quiz-secondario", mostraRisultati));
    const via = el("button", "quiz-pieno", "Inizia");
    via.type = "submit";
    azioni.appendChild(via);
    modulo.appendChild(azioni);
    modulo.addEventListener("submit", (e) => {
      e.preventDefault();
      const p = { nome: pulito(nome.value), numero: pulito(numero.value).replace(/\D/g, "").slice(0, 3), ruolo: ruolo.value };
      if (!q.coach && !p.nome) { errore.textContent = "Scrivi il tuo nome: serve al coach per vedere il risultato."; nome.focus(); return; }
      if (!q.coach) scrivi(CHIAVE_GIOCATORE, p);
      q.giocatore = q.coach ? { nome: "Coach", ruolo: p.ruolo } : p;
      inizia();
    });
    corpo.appendChild(modulo);
    if (!q.coach && !nome.value && matchMedia("(pointer: fine)").matches) setTimeout(() => nome.focus(), 50);
  }

  function inizia() {
    q.domande = preparaDomande(q.schemi, q.tipo, q.giocatore);
    if (!q.domande.length) { mostraInizio(); return; }
    q.corrente = 0;
    q.punti = 0;
    q.errori = [];
    mostraDomanda();
  }

  /* ---------- 2. Le domande ---------- */
  function mostraDomanda() {
    const d = q.domande[q.corrente];
    q.risposto = false;
    const corpo = pagina(`Domanda ${q.corrente + 1} di ${q.domande.length}`);
    const barra = el("div", "quiz-progresso");
    const pieno = el("span");
    pieno.style.width = `${(q.corrente / q.domande.length) * 100}%`;
    barra.appendChild(pieno);
    corpo.appendChild(barra);

    const domanda = el("p", "quiz-domanda");
    if (d.tipo === "schema") domanda.textContent = "Come si chiama questo schema?";
    else {
      domanda.append("In «");
      domanda.appendChild(el("strong", null, pulito(d.schema.nome) || "questo schema"));
      domanda.append("», che cosa fa ");
      domanda.appendChild(el("strong", "quiz-chi", nomeGiocatore(d.g)));
      domanda.append("?");
    }
    corpo.appendChild(domanda);

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "quiz-campo-svg campo");
    disegna(svg, d, false);
    corpo.appendChild(svg);

    const opzioni = el("div", "quiz-opzioni");
    d.opzioni.forEach((testo, i) => {
      const b = bottone("", "quiz-opzione", () => rispondi(d, testo, b, svg));
      b.appendChild(el("span", "quiz-tasto", String(i + 1)));
      b.appendChild(el("span", "quiz-opzione-testo", testo));
      opzioni.appendChild(b);
    });
    corpo.appendChild(opzioni);

    const esito = el("div", "quiz-esito");
    esito.hidden = true;
    corpo.appendChild(esito);
  }

  function rispondi(d, scelta, b, svg) {
    if (q.risposto) return;
    q.risposto = true;
    const giusto = chiave(scelta) === chiave(d.giusta);
    if (giusto) q.punti++;
    else q.errori.push({ schema: d.schema.id, nome: pulito(d.schema.nome), tipo: d.tipo,
      ...(d.tipo === "route" ? { giocatore: nomeGiocatore(d.g), route: d.giusta } : {}) });

    document.querySelectorAll("#quiz .quiz-opzione").forEach((x) => {
      x.disabled = true;
      const t = x.querySelector(".quiz-opzione-testo").textContent;
      if (chiave(t) === chiave(d.giusta)) x.classList.add("giusta");
      else if (x === b) x.classList.add("sbagliata");
    });
    // La route nascosta compare
    if (d.tipo === "route") { disegna(svg, d, true); svg.classList.add("svelato"); }

    const esito = document.querySelector("#quiz .quiz-esito");
    esito.hidden = false;
    esito.className = "quiz-esito " + (giusto ? "giusto" : "sbagliato");
    esito.innerHTML = "";
    const testo = el("p", null);
    if (giusto) testo.textContent = ["Esatto! 👍", "Giusto!", "Perfetto!", "Bravo!"][Math.floor(Math.random() * 4)];
    else if (d.tipo === "schema") testo.textContent = `No: è «${d.giusta}».`;
    else testo.textContent = `No: ${nomeGiocatore(d.g)} fa ${d.giusta}.`;
    esito.appendChild(testo);
    const ultima = q.corrente === q.domande.length - 1;
    const prossima = bottone(ultima ? "Vedi il risultato" : "Avanti →", "quiz-pieno", avanti);
    esito.appendChild(prossima);
    if (matchMedia("(pointer: fine)").matches) prossima.focus({ preventScroll: true });
    esito.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function avanti() {
    if (!q || !q.risposto) return;
    if (q.corrente < q.domande.length - 1) { q.corrente++; mostraDomanda(); }
    else mostraFine();
  }

  /* ---------- 3. Fine: punteggio e schemi da ripassare ---------- */
  function mostraFine() {
    q.corrente = null;
    const totale = q.domande.length;
    const corpo = pagina("Risultato");
    const quota = q.punti / totale;
    const grande = el("div", "quiz-punteggio");
    grande.appendChild(el("span", "quiz-punti", String(q.punti)));
    grande.appendChild(el("span", "quiz-su", `/ ${totale}`));
    corpo.appendChild(grande);
    corpo.appendChild(el("p", "quiz-giudizio",
      quota === 1 ? "Perfetto: conosci il playbook a memoria! 🏆"
        : quota >= 0.8 ? "Ottimo lavoro, ci sei quasi! 💪"
        : quota >= 0.5 ? "Buona base: ripassa gli schemi qui sotto."
        : "Serve un bel ripasso: riguarda gli schemi e riprova."));

    if (q.errori.length) {
      corpo.appendChild(el("h3", "quiz-sottotitolo", "Da ripassare"));
      const lista = el("ul", "quiz-ripasso");
      for (const e of q.errori) {
        const li = el("li");
        li.appendChild(el("strong", null, e.nome || "Schema senza nome"));
        if (e.tipo === "route") li.append(` — ${e.giocatore}: ${e.route}`);
        lista.appendChild(li);
      }
      corpo.appendChild(lista);
    }

    const stato = el("p", "quiz-invio");
    corpo.appendChild(stato);
    const azioni = el("div", "quiz-azioni");
    azioni.appendChild(bottone("Chiudi", "quiz-secondario", chiudi));
    azioni.appendChild(bottone("Rifai il quiz", "quiz-pieno", () => { if (q.coach) mostraInizio(); else inizia(); }));
    corpo.appendChild(azioni);

    // Il risultato va al coach (solo dal link condiviso)
    if (q.codice && !q.coach && typeof Cloud !== "undefined" && Cloud.configurato) {
      stato.textContent = "Invio il risultato al coach…";
      const r = { nome: q.giocatore.nome, numero: q.giocatore.numero, ruolo: q.giocatore.ruolo,
        punti: q.punti, totale, errori: q.errori.slice(0, 50) };
      const quiz = q;
      Cloud.salvaQuiz(q.codice, r)
        .then((ok) => { if (q === quiz) stato.textContent = ok ? "✓ Risultato inviato al coach" : "Il risultato non è stato salvato (link non più attivo)."; })
        .catch(() => { if (q === quiz) stato.textContent = "Non sono riuscito a mandare il risultato al coach (rete?)."; });
    }
  }

  /* ---------- Coach: risultati della squadra ---------- */
  async function mostraRisultati() {
    q.domande = null; q.corrente = null;
    const corpo = pagina("🎯 Quiz dei giocatori");
    corpo.appendChild(el("p", "quiz-testo",
      "I giocatori fanno il quiz dal link condiviso del playbook (pulsante 🎯 Quiz). Qui vedi chi l'ha fatto e gli schemi sbagliati più spesso."));
    const azioni = el("div", "quiz-azioni in-alto");
    azioni.appendChild(bottone("Prova il quiz", "quiz-pieno", mostraInizio));
    corpo.appendChild(azioni);
    const zona = el("div", "quiz-risultati");
    zona.appendChild(el("p", "quiz-testo tenue", "Carico i risultati…"));
    corpo.appendChild(zona);

    const quiz = q;
    let righe;
    try {
      if (typeof Cloud === "undefined" || !Cloud.attivo) throw new Error("I risultati si vedono con un account online.");
      righe = await Cloud.risultatiQuiz(q.playbook.id);
    } catch (errore) {
      if (q !== quiz) return;
      zona.innerHTML = "";
      zona.appendChild(el("p", "quiz-errore", errore.message));
      return;
    }
    if (q !== quiz) return;
    zona.innerHTML = "";
    if (!righe.length) {
      zona.appendChild(el("p", "quiz-testo tenue", "Nessun giocatore ha ancora fatto il quiz. Manda il link condiviso nel gruppo della squadra."));
      return;
    }
    zona.appendChild(tabellaGiocatori(righe));
    zona.appendChild(listaSbagliati(righe));
    if (!q.playbook.proprietario) {
      zona.appendChild(bottone("Azzera i risultati…", "quiz-link distruttivo", async (e) => {
        const b = e.currentTarget;
        if (b.dataset.conferma !== "1") { b.dataset.conferma = "1"; b.textContent = "Sicuro? Clicca di nuovo per cancellare tutto"; return; }
        try { await Cloud.azzeraQuiz(q.playbook.id); mostraRisultati(); }
        catch (errore) { b.textContent = errore.message; }
      }));
    }
  }

  function quando(data) {
    const d = new Date(data);
    const giorni = Math.floor((Date.now() - d) / 86400000);
    if (giorni <= 0) return "oggi";
    if (giorni === 1) return "ieri";
    if (giorni < 7) return `${giorni} giorni fa`;
    return d.toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  }

  function tabellaGiocatori(righe) {
    // Un giocatore = stesso nome (e numero)
    const per = new Map();
    for (const r of righe) {
      const k = `${chiave(r.nome)}|${r.numero || ""}`;
      if (!per.has(k)) per.set(k, []);
      per.get(k).push(r); // già dal più recente
    }
    const box = el("div", "quiz-blocco");
    box.appendChild(el("h3", "quiz-sottotitolo", `Giocatori (${per.size})`));
    const tab = el("table", "quiz-tabella");
    const testa = el("tr");
    for (const t of ["Giocatore", "Quiz", "Ultimo", "Migliore", ""]) testa.appendChild(el("th", null, t));
    tab.appendChild(testa);
    for (const lista of per.values()) {
      const ultimo = lista[0];
      const migliore = lista.reduce((m, r) => (r.punti / r.totale > m.punti / m.totale ? r : m), lista[0]);
      const tr = el("tr");
      const chi = el("td", "quiz-nome");
      chi.appendChild(el("strong", null, ultimo.nome));
      const sotto = [ultimo.numero ? `#${ultimo.numero}` : "", ultimo.ruolo || ""].filter(Boolean).join(" · ");
      if (sotto) chi.appendChild(el("span", "tenue", " " + sotto));
      tr.appendChild(chi);
      tr.appendChild(el("td", null, String(lista.length)));
      tr.appendChild(cellaPunti(ultimo));
      tr.appendChild(cellaPunti(migliore));
      tr.appendChild(el("td", "tenue", quando(ultimo.creato)));
      tab.appendChild(tr);
    }
    box.appendChild(tab);
    return box;
  }

  function cellaPunti(r) {
    const td = el("td");
    const quota = r.punti / r.totale;
    td.appendChild(el("span", "quiz-voto " + (quota >= 0.8 ? "alto" : quota >= 0.5 ? "medio" : "basso"), `${r.punti}/${r.totale}`));
    return td;
  }

  function listaSbagliati(righe) {
    const conti = new Map();
    for (const r of righe) {
      for (const e of Array.isArray(r.errori) ? r.errori : []) {
        const testo = e.tipo === "route" ? `${e.nome} — ${e.giocatore}: ${e.route}` : `${e.nome} (nome dello schema)`;
        conti.set(testo, (conti.get(testo) || 0) + 1);
      }
    }
    const box = el("div", "quiz-blocco");
    box.appendChild(el("h3", "quiz-sottotitolo", "Sbagliati più spesso"));
    const ordinati = [...conti.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!ordinati.length) { box.appendChild(el("p", "quiz-testo tenue", "Nessun errore: complimenti alla squadra! 🏆")); return box; }
    const max = ordinati[0][1];
    const lista = el("ul", "quiz-classifica");
    for (const [testo, n] of ordinati) {
      const li = el("li");
      li.appendChild(el("span", "quiz-classifica-testo", testo));
      const barra = el("span", "quiz-barra");
      const pieno = el("span");
      pieno.style.width = `${(n / max) * 100}%`;
      barra.appendChild(pieno);
      li.appendChild(barra);
      li.appendChild(el("span", "quiz-volte", n === 1 ? "1 volta" : `${n} volte`));
      lista.appendChild(li);
    }
    box.appendChild(lista);
    return box;
  }

  return { apri, chiudi, aperto, preparaDomande, quanteDomande, riconosciRoute, tracceConNome };
})();
