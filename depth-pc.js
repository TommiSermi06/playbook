/* ==========================================================================
   DEPTH CHART SUL COMPUTER (finestra + vista sul campo)
   --------------------------------------------------------------------------
   Menu ⋯ del playbook → «Depth chart…» (o il pulsante 👥 nell'editor):
   - schede Attacco / Difesa / unità degli special teams;
   - una riga per ogni posto usato dagli schemi (X, Y, T sinistro…),
     colonne Titolare / 2ª linea / 3ª linea: si scrive «12», «Rossi» o
     «#12 Rossi»; un giocatore nuovo entra da solo nella rosa;
   - a destra la rosa: numero e nome si correggono lì e cambiano ovunque.
   Il pulsante 👥 nell'editor sceglie cosa si vede sulle pedine:
   titolari, 2ª linea, 3ª linea o solo ruoli (vale su questo computer).
   Dati e regole: depth.js. Lo modifica solo il proprietario del playbook.
   ========================================================================== */
const DepthPC = (() => {
  let pb = null, gruppo = "attacco", idPb = null;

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

  const puoModificare = () => !CODICE_VISTA && Playbook.permesso(idPb) === "proprietario";
  const fresco = () => Playbook.trova(idPb);

  function salva() {
    Playbook.salva(pb);
    pb = fresco() || pb;
    if (playbookCorrente && playbookCorrente.id === idPb) playbookCorrente = pb;
    aggiornaCampo();
  }

  // Ridisegna editor ed elenco (le miniature mostrano i numeri)
  function aggiornaCampo() {
    if (typeof schemaCorrente !== "undefined" && schemaCorrente) ridisegna();
    if (typeof mostraElenco === "function" && playbookCorrente) mostraElenco();
    aggiornaPulsanteVista();
  }

  /* ---------- Finestra ---------- */
  function finestra() {
    let velo = document.getElementById("depth-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "depth-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio largo depth-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo"));
      const x = bottone("✕", "quiz-chiudi", chiudi);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.appendChild(testa);
      foglio.appendChild(el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation(); // niente scorciatoie dell'editor sotto la finestra
        if (e.key === "Escape") { e.preventDefault(); chiudi(); } // chiudi() salva prima il campo che stavi scrivendo
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apri(playbook, gruppoIniziale) {
    if (!playbook) return;
    if (typeof salvaInSospeso === "function" && !CODICE_VISTA) salvaInSospeso();
    idPb = playbook.id;
    pb = fresco() || playbook;
    const gruppi = gruppiDisponibili();
    gruppo = gruppoIniziale && gruppi.includes(gruppoIniziale) ? gruppoIniziale : gruppi[0] || "attacco";
    const velo = finestra();
    velo.querySelector(".quiz-titolo").textContent = `👥 Depth chart · ${pb.nome}`;
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostra();
  }

  function chiudi() {
    const velo = document.getElementById("depth-pc");
    if (!velo || velo.hidden) return;
    if (document.activeElement && velo.contains(document.activeElement)) document.activeElement.blur(); // salva il campo che stavi scrivendo
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  const schemi = () => schemiDelPlaybook(idPb);
  function gruppiDisponibili() {
    const posti = Depth.postiDelPlaybook(pb, schemi());
    const ordine = ["attacco", "difesa", ...UNITA_SPECIALI.map((u) => u.id), "speciali"];
    return ordine.filter((g) => posti.has(g) && posti.get(g).length);
  }

  /* ---------- Contenuto ---------- */
  function mostra() {
    const corpo = finestra().querySelector(".quiz-corpo");
    const scorri = corpo.scrollTop;
    corpo.innerHTML = "";
    const modifica = puoModificare();
    const tuttiPosti = Depth.postiDelPlaybook(pb, schemi());
    const gruppi = gruppiDisponibili();

    if (!gruppi.length) {
      corpo.appendChild(el("p", "quiz-testo", "Il playbook non ha ancora schemi: il depth chart si costruisce dai ruoli delle pedine (X, Y, QB, T…). Crea qualche schema e torna qui."));
      return;
    }

    // Schede: Attacco / Difesa / unità
    const schede = el("div", "partite-scelte");
    for (const g of gruppi) {
      const b = bottone(Depth.nomeGruppo(g), "partite-pillola" + (g === gruppo ? " attiva" : ""), () => { gruppo = g; mostra(); });
      schede.appendChild(b);
    }
    corpo.appendChild(schede);

    // Vista sul campo
    const barra = el("div", "depth-barra");
    barra.appendChild(el("span", "depth-etichetta", "Sul campo:"));
    const seg = el("div", "quiz-segmenti depth-viste");
    for (const v of Depth.VISTE) {
      seg.appendChild(bottone(Depth.NOMI_VISTA[v], "quiz-segmento" + (Depth.vista === v ? " attivo" : ""), () => {
        Depth.impostaVista(v); aggiornaCampo(); mostra();
      }));
    }
    barra.appendChild(seg);
    corpo.appendChild(barra);

    // Aiuti: riempi dai nomi già sulle pedine / togli le scritte doppie
    if (modifica) {
      const conNomi = schemi().some((s) => (s.giocatori || []).some((g) => g.numero || g.nome));
      const doppie = Depth.scritteDoppie(pb, schemi());
      const quante = doppie.reduce((n, d) => n + d.pedine.length, 0);
      const aiuti = el("div", "depth-aiuti");
      if (conNomi) {
        aiuti.appendChild(bottone("✨ Riempi dai nomi già scritti sulle pedine", "quiz-secondario", () => {
          const n = Depth.daiNomiSullePedine(pb, schemi());
          salva();
          mostra();
          mostraAvviso(n ? `Depth chart: ${n} ${n === 1 ? "posto compilato" : "posti compilati"} dai nomi sulle pedine` : "Niente di nuovo: i posti con un nome sulle pedine erano già compilati");
        }));
      }
      if (quante) {
        aiuti.appendChild(bottone(`Fai seguire il depth chart a ${quante} ${quante === 1 ? "pedina" : "pedine"} scritte a mano`, "quiz-secondario", () => togliScritte(doppie)));
      }
      if (aiuti.childNodes.length) {
        corpo.appendChild(aiuti);
        if (quante) corpo.appendChild(el("p", "depth-nota", "Le pedine con numero e nome scritti a mano mostrano sempre quelli. Se coincidono col titolare del depth chart, togli la scritta: la pedina resta uguale, ma da ora cambia insieme al depth chart (e con le riserve)."));
      }
    } else {
      corpo.appendChild(el("p", "depth-nota", "Il depth chart lo modifica il proprietario del playbook: qui lo vedi e scegli cosa mostrare sul campo."));
    }

    if (modifica) corpo.appendChild(el("p", "depth-nota", "In ogni casella scrivi il numero, il cognome o tutti e due («12», «Rossi», «#12 Rossi»): se il giocatore è già in rosa si completa da solo, se è nuovo entra in rosa. Casella vuota = nessuno."));
    const griglia = el("div", "depth-griglia");
    griglia.appendChild(tabella(tuttiPosti.get(gruppo) || [], modifica));
    griglia.appendChild(rosa(modifica));
    corpo.appendChild(griglia);
    corpo.scrollTop = scorri;
  }

  // Elenco per i suggerimenti: «#12 Rossi»
  function datalist() {
    let dl = document.getElementById("depth-rosa-lista");
    if (!dl) { dl = el("datalist"); dl.id = "depth-rosa-lista"; document.body.appendChild(dl); }
    dl.innerHTML = "";
    for (const r of ordinaRosa(pb.rosa || [])) dl.appendChild(Object.assign(document.createElement("option"), { value: testoRosa(r) }));
    return dl.id;
  }
  const ordinaRosa = (lista) => [...lista].sort((a, b) => (+a.numero || 999) - (+b.numero || 999) || (a.nome || "").localeCompare(b.nome || ""));

  function tabella(posti, modifica) {
    const box = el("div", "depth-tabella-box");
    const t = el("table", "depth-tabella");
    const th = el("tr");
    for (const testo of ["Ruolo", "Titolare", "2ª linea", "3ª linea"]) th.appendChild(el("th", "", testo));
    t.appendChild(el("thead")).appendChild(th);
    const corpo = el("tbody");
    const idLista = datalist();
    const doppi = Depth.doppioni(pb, gruppo);
    const verso = gruppo === "attacco" || gruppo === "difesa" ? gruppo : versoUnita(gruppo);
    let repartoPrima = null;
    for (const p of posti) {
      const reparto = ruoloDi(verso, p.ruolo);
      if (reparto !== repartoPrima) {
        const r = el("tr", "depth-reparto");
        const c = el("td", "", NOMI_RUOLI[reparto] || "Altri");
        c.colSpan = 4;
        r.appendChild(c);
        corpo.appendChild(r);
        repartoPrima = reparto;
      }
      const tr = el("tr");
      const ruolo = el("td", "depth-ruolo");
      ruolo.appendChild(el("strong", "", p.testo));
      ruolo.appendChild(el("small", "", p.schemi ? `in ${p.schemi} ${p.schemi === 1 ? "schema" : "schemi"}` : "non più negli schemi"));
      tr.appendChild(ruolo);
      for (let livello = 1; livello <= Depth.LIVELLI; livello++) {
        const td = el("td");
        const id = ((((pb.depth || {})[gruppo] || {})[p.chiave]) || [])[livello - 1];
        const r = id && (pb.rosa || []).find((x) => x.id === id);
        const input = el("input", "depth-cella");
        input.type = "text";
        input.value = r ? testoRosa(r) : "";
        input.placeholder = modifica ? "—" : "";
        input.disabled = !modifica;
        input.setAttribute("list", idLista);
        input.setAttribute("aria-label", `${p.testo}, ${["titolare", "2ª linea", "3ª linea"][livello - 1]}`);
        input.dataset.chiave = p.chiave;
        input.dataset.livello = livello;
        const doppio = r && doppi.find((d) => d.id === r.id && d.livello === livello);
        if (doppio) {
          td.classList.add("doppio");
          input.title = `${testoRosa(r)} è ${livello === 1 ? "titolare" : `in ${livello}ª linea`} anche come ${doppio.posti.filter((k) => k !== p.chiave).map((k) => Depth.descriviPosto(k).testo).join(", ")}`;
        }
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
        input.addEventListener("change", () => cambiaCella(input, p.chiave, livello));
        td.appendChild(input);
        tr.appendChild(td);
      }
      corpo.appendChild(tr);
    }
    t.appendChild(corpo);
    box.appendChild(t);
    if (doppi.length) box.appendChild(el("p", "depth-nota avviso", "In rosso: lo stesso giocatore è nello stesso livello in due posti. Va bene solo se gioca davvero in entrambi (in schemi diversi)."));
    return box;
  }

  function cambiaCella(input, chiave, livello) {
    pb = fresco() || pb;
    const testo = input.value.trim();
    if (!testo) Depth.assegna(pb, gruppo, chiave, livello, null);
    else {
      const { numero, nome } = leggiTestoRosa(testo);
      const r = Depth.giocatoreRosa(pb, numero, nome);
      if (!r) { input.value = ""; return; }
      Depth.assegna(pb, gruppo, chiave, livello, r.id);
    }
    salva();
    // Ridisegna la finestra senza perdere il punto in cui eri
    const prossimo = document.activeElement && document.activeElement.classList.contains("depth-cella")
      ? { chiave: document.activeElement.dataset.chiave, livello: document.activeElement.dataset.livello } : null;
    mostra();
    if (prossimo) {
      const dopo = [...document.querySelectorAll("#depth-pc .depth-cella")].find((x) => x.dataset.chiave === prossimo.chiave && x.dataset.livello === prossimo.livello);
      if (dopo) dopo.focus();
    }
  }

  /* ---------- Rosa ---------- */
  function rosa(modifica) {
    const box = el("div", "depth-rosa");
    const lista = ordinaRosa(pb.rosa || []);
    box.appendChild(el("h3", "depth-titoletto", `Rosa · ${lista.length} ${lista.length === 1 ? "giocatore" : "giocatori"}`));
    if (!lista.length) box.appendChild(el("p", "depth-nota", "Ancora vuota: scrivi i giocatori nelle caselle a sinistra («12», «Rossi» o «#12 Rossi») oppure aggiungili qui sotto."));
    // Dove gioca ognuno
    const usi = new Map();
    for (const [g, righe] of Object.entries(pb.depth || {})) {
      for (const [chiave, col] of Object.entries(righe)) {
        col.forEach((id, i) => {
          if (!id) return;
          if (!usi.has(id)) usi.set(id, []);
          usi.get(id).push(`${Depth.descriviPosto(chiave).testo}${i ? ` (${i + 1}ª)` : ""}${g !== gruppo ? ` · ${Depth.nomeGruppo(g)}` : ""}`);
        });
      }
    }
    const ul = el("ul", "depth-rosa-lista");
    for (const r of lista) {
      const li = el("li");
      if (modifica) {
        const n = el("input", "depth-numero");
        n.value = r.numero || "";
        n.placeholder = "#";
        n.inputMode = "numeric";
        n.setAttribute("aria-label", "Numero");
        const s = el("input", "depth-nome");
        s.value = r.nome || "";
        s.placeholder = "Nome";
        s.setAttribute("aria-label", "Nome");
        const salvaRiga = () => {
          pb = fresco() || pb;
          const x = (pb.rosa || []).find((y) => y.id === r.id);
          if (!x) return;
          const numero = pulisciNumero(n.value), nome = pulisciNome(s.value);
          if (!numero && !nome) { n.value = x.numero; s.value = x.nome; return; }
          if (numero === x.numero && nome === x.nome) return;
          x.numero = numero; x.nome = nome;
          salva();
          mostra();
        };
        for (const c of [n, s]) {
          c.addEventListener("change", salvaRiga);
          c.addEventListener("keydown", (e) => { if (e.key === "Enter") c.blur(); });
        }
        li.append(n, s);
        const via = bottone("✕", "depth-togli", () => {
          pb = fresco() || pb;
          Depth.togliDallaRosa(pb, r.id);
          salva();
          mostra();
          mostraAvviso(`${testoRosa(r)} tolto dalla rosa e dal depth chart`);
        });
        via.title = "Togli dalla rosa (e dal depth chart)";
        via.setAttribute("aria-label", `Togli ${testoRosa(r)}`);
        li.appendChild(via);
      } else {
        li.appendChild(el("span", "depth-nome-fisso", testoRosa(r)));
      }
      const dove = usi.get(r.id);
      li.appendChild(el("small", "depth-dove", dove ? dove.join(", ") : "Riserva senza posto"));
      ul.appendChild(li);
    }
    box.appendChild(ul);

    if (modifica) {
      const form = el("form", "depth-aggiungi");
      const n = el("input", "depth-numero");
      n.placeholder = "#";
      n.inputMode = "numeric";
      n.setAttribute("aria-label", "Numero del nuovo giocatore");
      const s = el("input", "depth-nome");
      s.placeholder = "Nuovo giocatore";
      s.setAttribute("aria-label", "Nome del nuovo giocatore");
      const ok = el("button", "quiz-pieno", "＋");
      ok.type = "submit";
      ok.setAttribute("aria-label", "Aggiungi alla rosa");
      form.append(n, s, ok);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        pb = fresco() || pb;
        if (!Depth.giocatoreRosa(pb, n.value, s.value)) { s.focus(); return; }
        salva();
        mostra();
        const nuovo = document.querySelector("#depth-pc .depth-aggiungi .depth-numero");
        if (nuovo) nuovo.focus();
      });
      box.appendChild(form);
    }
    return box;
  }

  // Le pedine scritte a mano uguali al titolare: si toglie la scritta
  function togliScritte(doppie) {
    const prima = doppie.map(({ schema, pedine }) => ({ id: schema.id, pedine: pedine.map((g) => ({ id: g.id, numero: g.numero, nome: g.nome })) }));
    const applica = (togli) => {
      const cambiati = [];
      for (const d of prima) {
        const s = typeof schemaCorrente !== "undefined" && schemaCorrente && schemaCorrente.id === d.id ? schemaCorrente : Dati.trova(d.id);
        if (!s || s.bloccato) continue;
        for (const v of d.pedine) {
          const g = s.giocatori.find((x) => x.id === v.id);
          if (g) impostaNumeroNome(g, togli ? "" : v.numero, togli ? "" : v.nome);
        }
        cambiati.push(s);
      }
      Dati.aggiornaMolti(cambiati);
      aggiornaCampo();
      if (!finestra().hidden) mostra();
      return cambiati.length;
    };
    const n = applica(true);
    mostraAvviso(`Scritte tolte in ${n} ${n === 1 ? "schema" : "schemi"}: ora seguono il depth chart`, () => applica(false));
  }

  /* ---------- Pulsante 👥 nell'editor ---------- */
  function aggiornaPulsanteVista() {
    const b = document.getElementById("btn-giocatori");
    if (!b) return;
    const attivo = Depth.attivo(playbookCorrente && Playbook.trova(playbookCorrente.id));
    b.hidden = !attivo && !(playbookCorrente && puoModificarePb(playbookCorrente.id));
    b.querySelector("span").textContent = attivo ? Depth.NOMI_VISTA[Depth.vista] : "Depth chart";
    b.classList.toggle("attivo", attivo && Depth.vista !== "1");
  }
  const puoModificarePb = (id) => !CODICE_VISTA && Playbook.permesso(id) === "proprietario";

  function apriMenuVista(bottoneVista) {
    chiudiMenuVista();
    const pbAperto = playbookCorrente && Playbook.trova(playbookCorrente.id);
    if (!Depth.attivo(pbAperto)) { apri(playbookCorrente, schemaCorrente ? Depth.gruppoDi(schemaCorrente) : undefined); return; }
    const menu = el("div", "menu-scheda menu-vista");
    menu.id = "menu-vista";
    for (const v of Depth.VISTE) {
      const b = bottone((Depth.vista === v ? "✓ " : "") + Depth.NOMI_VISTA[v], "", () => {
        Depth.impostaVista(v); chiudiMenuVista(); aggiornaCampo();
      });
      menu.appendChild(b);
    }
    menu.appendChild(el("hr"));
    menu.appendChild(bottone(puoModificarePb(pbAperto.id) ? "Modifica il depth chart…" : "Vedi il depth chart…", "", () => {
      chiudiMenuVista(); apri(pbAperto, schemaCorrente ? Depth.gruppoDi(schemaCorrente) : undefined);
    }));
    document.body.appendChild(menu);
    requestAnimationFrame(() => menu.classList.add("visibile"));
    const r = bottoneVista.getBoundingClientRect();
    menu.style.top = `${r.bottom + 6}px`;
    menu.style.left = `${Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth))}px`;
    setTimeout(() => document.addEventListener("pointerdown", fuoriMenu, true));
  }
  function fuoriMenu(e) {
    const m = document.getElementById("menu-vista");
    if (m && !m.contains(e.target) && e.target.closest("#btn-giocatori") === null) chiudiMenuVista();
  }
  function chiudiMenuVista() {
    const m = document.getElementById("menu-vista");
    if (m) m.remove();
    document.removeEventListener("pointerdown", fuoriMenu, true);
  }

  const b = document.getElementById("btn-giocatori");
  if (b) b.addEventListener("click", () => (document.getElementById("menu-vista") ? chiudiMenuVista() : apriMenuVista(b)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") chiudiMenuVista(); });

  return { apri, chiudi, aggiornaPulsanteVista };
})();
