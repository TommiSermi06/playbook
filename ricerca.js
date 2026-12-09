/* ==========================================================================
   RICERCA RAPIDA (computer): Ctrl+K (⌘K sul Mac)
   --------------------------------------------------------------------------
   Una casella sola per arrivare dappertutto, scrivendo:
   - gli SCHEMI del playbook aperto (nome, numero di chiamata, formazione,
     categoria, tag): «12» trova lo schema numero 12;
   - i PLAYBOOK;
   - i COMANDI: «stampa», «riunione», «piano», «scouting», «depth»,
     «nuovo schema difesa», «tema chiaro»…
   ↑ ↓ per scegliere, Invio per aprire, Esc per chiudere.
   ========================================================================== */
const Ricerca = (() => {
  let velo = null, scelta = 0, risultati = [];

  const normale = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9# ]+/g, " ").replace(/\s+/g, " ").trim();
  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  const pbAperto = () => (typeof playbookCorrente !== "undefined" && playbookCorrente ? Playbook.trova(playbookCorrente.id) || playbookCorrente : null);
  const proprietario = () => pbAperto() && Playbook.permesso(pbAperto().id) === "proprietario";

  // I comandi: [testo, parole in più, azione, quando c'è]
  function comandi() {
    const pb = pbAperto();
    const schema = typeof schemaCorrente !== "undefined" ? schemaCorrente : null;
    const lista = [
      ["＋ Nuovo schema d'attacco", "crea aggiungi offense", () => { scegliLato("attacco"); nuovoSchema(); }, pb],
      ["＋ Nuovo schema di difesa", "crea aggiungi defense", () => { scegliLato("difesa"); nuovoSchema(); }, pb],
      ["＋ Nuovo special team", "crea kickoff punt field goal", () => { scegliLato("speciali"); nuovoSchema(); }, pb],
      ["🖨 Stampa", "pdf wristband call sheet playbook foglio", () => apriFoglioStampa(), pb],
      ["📽 Riunione", "presenta proiettore lavagna", () => Riunione.apri(), schema],
      ["📋 Piani partita", "piano game plan avversario", () => Piani.apri(pb), pb],
      ["🔎 Scouting avversari", "scout video hudl tendenze", () => ScoutPC.apri(pb), pb],
      ["🆚 Cosa batte cosa", "coperture funziona contro", () => ControPC.apriTabella(pb), pb],
      ["👥 Depth chart", "titolari riserve rosa", () => DepthPC.apri(pb), pb],
      ["🧱 Protezioni della linea", "linea ol slide", () => LineaPC.apriProtezioni(), pb && proprietario() && (pb.protezioni || []).length],
      ["📊 Partite e statistiche", "report gara", () => PartitePC.apri(pb), pb],
      ["🎓 Quiz dei giocatori", "quiz risultati", () => apriQuiz(pb), pb],
      ["📚 Libreria", "formazioni schemi pronti", () => document.getElementById("btn-libreria").click(), pb],
      ["🕘 Cronologia versioni", "versioni ripristina", () => Versioni.apri(), schema],
      ["⧉ Duplica lo schema", "copia", () => duplica(), schema],
      ["✓ Segna tutti gli schemi come visti", "novità nuovi modificati staff", () => Commenti.segnaTuttiVisti(), pb && typeof Commenti !== "undefined" && Commenti.nuoviNelPlaybook() > 0],
      ["⇄ Stesso schema da un'altra formazione", "formazione copia trasforma concetto", () => AltraFormazione.apri(), schema && schema.lato !== "speciali" && typeof AltraFormazione !== "undefined"],
      ["↪ Copia in un altro playbook", "sposta copia", () => Copia.apri(), pb],
      ["☑ Scegli più schemi", "modifica insieme selezione multipla tutti elimina", () => Multipla.entra(), pb && typeof Multipla !== "undefined" && !(typeof modificheVietate === "function" && modificheVietate())],
      ["☀️ Tema chiaro / 🌙 scuro", "tema colori notte giorno", () => impostaTema(temaChiaro() ? "scuro" : "chiaro"), true],
      ["🏠 I tuoi playbook", "home playbook", () => mostraHome(), pb],
      ["💾 Copia di sicurezza", "backup salva file ripristina esporta", () => CopiaSicurezza.apri(), typeof CopiaSicurezza !== "undefined" && !(typeof CODICE_VISTA !== "undefined" && CODICE_VISTA)],
      ["🔒 PIN e Face ID", "accesso blocco pin", () => Blocco.apriImpostazioni(Cloud.utente, { squadra: { nome: Squadra.nome, logo: Squadra.logo } }), Cloud.utente && Cloud.utente.id !== "locale"],
    ];
    // Le coperture automatiche, se è aperto uno schema di difesa
    if (typeof COPERTURE !== "undefined" && schema && schema.lato === "difesa" && !schema.bloccato && !(typeof modificheVietate === "function" && modificheVietate())) {
      for (const c of COPERTURE) lista.push([`🛡 ${c.nome} automatica`, `copertura cover ${c.sigla} ${c.uomo ? "uomo man" : "zona zone"}`, () => Coperture.applica(c.id), true]);
    }
    return lista.filter((c) => c[3]).map(([testo, parole, azione]) => ({ tipo: "comando", testo, cerca: normale(testo + " " + parole), azione }));
  }

  function schemi() {
    const pb = pbAperto();
    if (!pb) return [];
    return schemiDelPlaybook(pb.id).map((s) => {
      const lato = typeof NOMI_LATO !== "undefined" ? NOMI_LATO[s.lato] : s.lato;
      const sotto = [lato, nomeFormazione(s), typeof nomeCategoria === "function" ? nomeCategoria(s) : ""].filter(Boolean).join(" · ");
      return {
        tipo: "schema", testo: `${s.chiamata ? s.chiamata + " · " : ""}${s.nome || "Senza nome"}`, sotto, numero: s.chiamata || null,
        cerca: normale(`${s.nome} ${sotto} ${(s.tag || []).join(" ")} ${s.chiamata || ""}`),
        azione: () => apriEditor(s.id),
      };
    });
  }

  function playbook() {
    const aperto = pbAperto();
    return Playbook.tutti().filter((p) => !aperto || p.id !== aperto.id).map((p) => ({
      tipo: "playbook", testo: `📘 ${p.nome}`, sotto: p.proprietario ? "Playbook di un altro coach" : "Playbook", cerca: normale(p.nome + " playbook"),
      azione: () => apriPlaybook(p.id),
    }));
  }

  function cerca(testo) {
    const q = normale(testo);
    const tutti = [...schemi(), ...comandi(), ...playbook()];
    if (!q) return [...schemi().slice(0, 12), ...comandi().slice(0, 8), ...playbook().slice(0, 8)];
    const parole = q.split(" ");
    const punti = (v) => {
      if (v.numero != null && String(v.numero) === q) return 100; // «12» → lo schema numero 12
      if (!parole.every((p) => v.cerca.includes(p))) return -1;
      let p = 10;
      if (v.cerca.startsWith(q)) p += 20;
      if (normale(v.testo).includes(q)) p += 10;
      if (v.tipo === "schema") p += 2;
      return p;
    };
    return tutti.map((v) => ({ v, p: punti(v) })).filter((x) => x.p >= 0).sort((a, b) => b.p - a.p).slice(0, 40).map((x) => x.v);
  }

  /* ---------- Finestra ---------- */
  function apri() {
    if (velo) { chiudi(); return; }
    if (typeof Blocco !== "undefined" && Blocco.aperto) return;
    velo = el("div", "ricerca-velo");
    const box = el("div", "ricerca");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Ricerca rapida");
    const input = el("input", "ricerca-input");
    input.type = "text";
    input.placeholder = pbAperto() ? "Cerca uno schema (anche col numero), un comando o un playbook…" : "Cerca un playbook o un comando…";
    input.setAttribute("aria-label", "Cerca");
    const lista = el("div", "ricerca-lista");
    lista.setAttribute("role", "listbox");
    const piede = el("div", "ricerca-piede", "↑ ↓ per scegliere · Invio per aprire · Esc per chiudere");
    box.append(input, lista, piede);
    velo.appendChild(box);
    velo.addEventListener("pointerdown", (e) => { if (e.target === velo) chiudi(); });
    document.body.appendChild(velo);
    const aggiorna = () => {
      risultati = cerca(input.value);
      scelta = 0;
      disegna(lista);
    };
    input.addEventListener("input", aggiorna);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); scelta = Math.min(risultati.length - 1, scelta + 1); disegna(lista); }
      else if (e.key === "ArrowUp") { e.preventDefault(); scelta = Math.max(0, scelta - 1); disegna(lista); }
      else if (e.key === "Enter") { e.preventDefault(); esegui(risultati[scelta]); }
      else if (e.key === "Escape") { e.preventDefault(); chiudi(); }
      e.stopPropagation();
    });
    aggiorna();
    requestAnimationFrame(() => { velo.classList.add("visibile"); input.focus(); });
  }

  function disegna(lista) {
    lista.innerHTML = "";
    if (!risultati.length) { lista.appendChild(el("p", "ricerca-vuota", "Niente con queste parole.")); return; }
    let tipo = null;
    const nomi = { schema: "Schemi", comando: "Comandi", playbook: "Playbook" };
    risultati.forEach((r, i) => {
      if (r.tipo !== tipo) { lista.appendChild(el("div", "ricerca-gruppo", nomi[r.tipo])); tipo = r.tipo; }
      const b = el("button", "ricerca-voce" + (i === scelta ? " attiva" : ""));
      b.type = "button";
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", String(i === scelta));
      b.appendChild(el("span", "ricerca-testo", r.testo));
      if (r.sotto) b.appendChild(el("span", "ricerca-sotto", r.sotto));
      b.addEventListener("click", () => esegui(r));
      b.addEventListener("mousemove", () => { if (scelta !== i) { scelta = i; lista.querySelectorAll(".ricerca-voce").forEach((x, j) => x.classList.toggle("attiva", j === i)); } });
      lista.appendChild(b);
    });
    const attiva = lista.querySelector(".ricerca-voce.attiva");
    if (attiva) attiva.scrollIntoView({ block: "nearest" });
  }

  function esegui(r) {
    if (!r) return;
    chiudi();
    setTimeout(() => { try { r.azione(); } catch (e) { mostraAvviso("Qui non si può: apri prima un playbook o uno schema"); } }, 30);
  }

  function chiudi() {
    if (!velo) return;
    const v = velo;
    velo = null;
    v.classList.remove("visibile");
    setTimeout(() => v.remove(), 150);
  }

  // Ctrl+K / ⌘K da qualunque punto (anche mentre scrivi)
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
      if (!document.getElementById("intro") || !document.getElementById("intro").hidden) return; // prima di entrare: niente
      e.preventDefault();
      e.stopPropagation();
      apri();
    }
  }, true);

  return { apri, chiudi };
})();
