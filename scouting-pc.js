/* ==========================================================================
   SCOUTING SUL COMPUTER: la finestra (dati e calcoli in scouting.js)
   --------------------------------------------------------------------------
   Elenco degli avversari → un avversario:
   - a sinistra il VIDEO (file sul computer o link Hudl), i chip per
     segnare l'azione e l'elenco delle azioni del video scelto;
   - a destra il REPORT di tutti i suoi video: frasi, situazioni,
     coperture. Clic su una frase o su una situazione: rivedi in fila le
     sue azioni (col video sul computer).
   Tasti (fuori dalle caselle di testo): Spazio play/pausa, ← → 5 secondi
   (con Maiusc 1), 1–4 il down, Invio aggiunge l'azione, Esc indietro.
   ========================================================================== */

/* Analisi automatica del video (🤖, scouting-auto.js): nascosta su richiesta
   del coach perché sulle riprese vere non legge abbastanza bene. Il codice
   resta: per riaccenderla, true qui e lo script scouting-auto.js in index.html. */
const ANALISI_AUTOMATICA = false;
const ScoutPC = (() => {
  let idPb = null, avv = null, idVideo = null, modificaId = null;
  let f = {}; // l'azione che stai segnando
  let player = null, urlVideo = null, videoCaricato = null;
  let revisione = null; // { titolo, azioni: [...], i }

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function bottone(testo, classe, azione, titolo) {
    const b = el("button", classe, testo);
    b.type = "button";
    if (titolo) b.title = titolo;
    b.addEventListener("click", azione);
    return b;
  }
  const puoModificare = () => !CODICE_VISTA && ["proprietario", "modifica"].includes(Playbook.permesso(idPb));
  const proprietario = () => !CODICE_VISTA && Playbook.permesso(idPb) === "proprietario";
  const pb = () => Playbook.trova(idPb);
  const minuti = (t) => (t == null ? "" : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`);
  const leggiMinuti = (s) => {
    const m = String(s || "").trim().match(/^(\d{1,3})(?:[:.,](\d{1,2}))?$/);
    return m ? (+m[1]) * 60 + (+(m[2] || 0)) : null;
  };
  const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const formVuota = (tieni = {}) => ({ down: null, distanza: null, zona: tieni.zona || null, fronte: tieni.fronte || null, guscio: null, copertura: null, pressione: null, contro: tieni.contro || null, nota: "", minuto: "" });

  /* ---------- Finestra ---------- */
  function finestra() {
    let velo = document.getElementById("scout-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "scout-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio scout-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo"));
      const x = bottone("✕", "quiz-chiudi", chiudi);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      // I tasti: dentro la finestra arrivano prima alle caselle (Invio nella nota,
      // nel fronte «Altro»…), poi qui; fuori dalla finestra si fermano subito
      velo.addEventListener("keydown", tasti);
      document.addEventListener("keydown", (e) => { if (!velo.contains(e.target)) tasti(e); }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apri(playbook, avversario = null) {
    if (!playbook) return;
    if (typeof salvaInSospeso === "function" && !CODICE_VISTA) salvaInSospeso();
    idPb = playbook.id;
    avv = avversario;
    idVideo = null;
    modificaId = null;
    revisione = null;
    f = formVuota();
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostra();
    Partite.scarica(idPb).then(() => { if (!velo.hidden) mostra(); }).catch(() => { /* senza rete: quello che c'è qui */ });
  }
  function chiudi() {
    const velo = document.getElementById("scout-pc");
    if (!velo || velo.hidden) return;
    if (player) player.pause();
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  function mostra() {
    const velo = finestra();
    velo.querySelector(".quiz-titolo").textContent = avv ? `🔎 Scouting · ${avv}` : `🔎 Scouting avversari · ${(pb() || {}).nome || ""}`;
    velo.querySelector(".scout-foglio").classList.toggle("aperto", Boolean(avv));
    const corpo = velo.querySelector(".quiz-corpo");
    const scorri = corpo.scrollTop;
    corpo.innerHTML = "";
    if (avv) mostraAvversario(corpo); else mostraElenco(corpo);
    corpo.scrollTop = scorri;
  }

  /* ---------- Elenco degli avversari ---------- */
  function mostraElenco(corpo) {
    if (puoModificare()) {
      const form = el("form", "piani-nuovo scout-nuovo");
      const a = el("input");
      a.placeholder = "Avversario (es. Rhinos)";
      a.maxLength = 40;
      a.setAttribute("list", "scout-avversari-noti");
      const dl = el("datalist");
      dl.id = "scout-avversari-noti";
      for (const x of Scout.avversari(idPb)) dl.appendChild(new Option(x.nome));
      const fo = el("input");
      fo.placeholder = "Che video guardi (es. vs Lions del 5/10)";
      fo.maxLength = 60;
      const ok = el("button", "quiz-pieno", "＋ Nuovo scouting");
      ok.type = "submit";
      form.append(a, dl, fo, ok);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!a.value.trim()) { a.focus(); return; }
        const r = nuovoVideo(a.value.trim(), fo.value.trim());
        avv = r.avversario;
        idVideo = r.id;
        mostra();
      });
      corpo.appendChild(form);
    }
    const lista = Scout.avversari(idPb);
    if (!lista.length) {
      corpo.appendChild(el("p", "quiz-testo", "Ancora nessuno scouting. Scrivi l'avversario e il video che stai guardando (es. «vs Lions del 5/10») e premi «＋ Nuovo scouting». Poi segni ogni azione della loro difesa con pochi clic: down e distanza, fronte, copertura, blitz."));
    }
    const ul = el("div", "piani-elenco");
    for (const x of lista) {
      const carta = el("div", "piani-carta");
      const apriB = bottone("", "piani-carta-apri", () => { avv = x.nome; idVideo = null; mostra(); });
      apriB.appendChild(el("strong", "", x.nome));
      apriB.appendChild(el("span", "", `${x.video.length} ${x.video.length === 1 ? "video" : "video"} · ${x.azioni} ${x.azioni === 1 ? "azione" : "azioni"}`));
      carta.appendChild(apriB);
      ul.appendChild(carta);
    }
    corpo.appendChild(ul);

    // Video tenuti su questo computer
    const ind = VideoLocali.indice();
    const ids = Object.keys(ind);
    const box = el("section", "scout-spazio");
    box.appendChild(el("h3", "", `Video su questo computer · ${VideoLocali.gb(VideoLocali.usato())} di ${VideoLocali.gb(VideoLocali.LIMITE)}`));
    const barra = el("div", "scout-spazio-barra");
    const pieno = el("span");
    pieno.style.width = `${Math.min(100, (VideoLocali.usato() / VideoLocali.LIMITE) * 100)}%`;
    barra.appendChild(pieno);
    box.appendChild(barra);
    if (!ids.length) box.appendChild(el("p", "piani-nota", "Nessun video caricato. I video restano solo su questo computer (nel browser), anche dopo l'analisi, finché non li togli."));
    for (const id of ids.sort((a, b) => ind[b].creato - ind[a].creato)) {
      const r = Partite.trova(id);
      const riga = el("div", "scout-spazio-riga");
      riga.appendChild(el("span", "", `${r ? `${r.avversario} · ${r.fonte || "video"}` : "Scouting eliminato"} — ${ind[id].nome}`));
      riga.appendChild(el("small", "", VideoLocali.gb(ind[id].dimensione)));
      riga.appendChild(bottone("Togli", "piani-mini", async () => {
        if (videoCaricato === id) scollegaVideo();
        await VideoLocali.elimina(id);
        mostra();
        mostraAvviso("Video tolto da questo computer (le azioni segnate restano)");
      }, "Toglie il file dal computer per liberare spazio"));
      box.appendChild(riga);
    }
    corpo.appendChild(box);
  }

  function nuovoVideo(avversario, fonte) {
    const b = pb();
    const r = {
      id: "sc_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      scout: true, playbook: idPb,
      utente: (b && b.proprietario) || (Cloud.utente ? Cloud.utente.id : "locale"),
      avversario: avversario.slice(0, 40), fonte: (fonte || "Video").slice(0, 60),
      data: oggi(), azioni: [], creata: Date.now(),
    };
    Partite.salva(r);
    return r;
  }

  /* ---------- Un avversario: video, chip, azioni, report ---------- */
  function mostraAvversario(corpo) {
    const vid = Scout.video(idPb, avv);
    if (!vid.some((r) => r.id === idVideo)) idVideo = vid.length ? vid[vid.length - 1].id : null;
    const rec = idVideo ? Partite.trova(idVideo) : null;

    const barra = el("div", "piani-barra");
    barra.appendChild(bottone("‹ Avversari", "quiz-secondario", () => { avv = null; revisione = null; if (player) player.pause(); mostra(); }));
    const sel = el("select", "scout-video-scelta");
    sel.setAttribute("aria-label", "Video");
    for (const r of vid) sel.appendChild(new Option(`🎞 ${r.fonte || "Video"} · ${(r.azioni || []).length} azioni`, r.id));
    sel.value = idVideo || "";
    sel.addEventListener("change", () => { idVideo = sel.value; modificaId = null; revisione = null; mostra(); });
    barra.appendChild(sel);
    if (puoModificare()) {
      barra.appendChild(bottone("＋ Altro video", "quiz-secondario", () => {
        const nome = prompt(`Che video di ${avv} guardi? (es. vs Bears del 12/10)`, "");
        if (nome == null) return;
        const r = nuovoVideo(avv, nome.trim());
        idVideo = r.id;
        mostra();
      }));
    }
    barra.appendChild(el("span", "piani-conta", ""));
    barra.appendChild(bottone("🆚 Cosa batte cosa", "quiz-secondario", () => ControPC.apriTabella(pb()), "Segna quali schemi funzionano contro quali difese"));
    const piano = ((pb() || {}).piani || []).find((p) => Scout.normale(p.avversario) === Scout.normale(avv));
    barra.appendChild(bottone(piano ? `📋 Piano vs ${avv}` : "📋 Crea il piano", "quiz-pieno", () => {
      chiudi();
      setTimeout(() => (piano ? Piani.apri(pb(), piano.id) : Piani.apri(pb(), null, { nuovo: avv })), 220);
    }));
    corpo.appendChild(barra);

    const griglia = el("div", "scout-griglia");
    const sx = el("section", "piani-col scout-sx");
    const dx = el("section", "piani-col scout-dx");
    griglia.append(sx, dx);
    corpo.appendChild(griglia);
    if (rec) {
      sx.appendChild(pannelloVideo(rec));
      if (puoModificare()) sx.appendChild(moduloAzione(rec));
      sx.appendChild(elencoAzioni(rec));
    } else {
      sx.appendChild(el("p", "quiz-testo", "Nessun video per questo avversario."));
    }
    dx.appendChild(report());
  }

  /* ---------- Il video ---------- */
  function pannelloVideo(rec) {
    const box = el("div", "scout-video");
    if (!player) {
      player = document.createElement("video");
      player.className = "scout-player";
      player.controls = true;
      player.preload = "metadata";
      player.addEventListener("timeupdate", () => {
        const t = document.querySelector("#scout-pc .scout-adesso");
        if (t) t.textContent = `⏱ ${minuti(player.currentTime)}`;
        seguiRevisione();
      });
    }
    const qui = VideoLocali.presente(rec.id);
    if (qui) {
      box.appendChild(player);
      if (videoCaricato !== rec.id) caricaVideo(rec.id);
      if (revisione) box.appendChild(bannerRevisione());
    } else {
      if (player.parentNode) player.parentNode.removeChild(player);
      const vuoto = el("div", "scout-video-vuoto");
      vuoto.appendChild(el("p", "", rec.video
        ? `Il file «${rec.video.nome}» è sul computer dove è stato caricato: qui non c'è. Puoi caricarlo anche su questo computer, o usare il link Hudl.`
        : "Carica il video della partita dal computer: resta qui, anche dopo l'analisi (fino a 10 GB di video in tutto). Oppure usa il link Hudl qui sotto."));
      vuoto.appendChild(caricaFile(rec));
      box.appendChild(vuoto);
    }
    // File e Hudl
    const righe = el("div", "scout-video-righe");
    if (ANALISI_AUTOMATICA && typeof ScoutAutoPC !== "undefined" && qui && puoModificare()) {
      const r = Partite.trova(rec.id);
      const inSospeso = r && r.auto && r.auto.righe && r.auto.righe.length;
      righe.appendChild(bottone(inSospeso ? `🤖 Riprendi la revisione (${r.auto.righe.filter((x) => !x.tolta).length} azioni)` : "🤖 Analizza il video da solo", "quiz-pieno scout-auto-btn", () => {
        if (player) player.pause();
        const formato = ((pb() || {}).formato) || "11";
        ScoutAutoPC.apri(Partite.trova(rec.id), { giocatori: (FORMATI[formato] || FORMATI["11"]).giocatori, alTermine: () => mostra() });
      }, "Trova da solo ogni azione e legge lo schieramento della difesa prima dello snap"));
    }
    if (qui) {
      const info = VideoLocali.indice()[rec.id];
      righe.appendChild(el("span", "piani-nota", `💾 ${info.nome} · ${VideoLocali.gb(info.dimensione)} su questo computer`));
      righe.appendChild(bottone("Togli dal computer", "piani-mini", async () => {
        scollegaVideo();
        await VideoLocali.elimina(rec.id);
        mostra();
        mostraAvviso("Video tolto da questo computer (le azioni restano)");
      }));
    }
    const hudl = el("div", "scout-hudl");
    const url = el("input");
    url.type = "url";
    url.placeholder = "Link del video su Hudl (si apre in una finestra accanto)";
    url.value = rec.hudl || "";
    url.disabled = !puoModificare();
    url.addEventListener("change", () => {
      const r = Partite.trova(rec.id);
      const v = url.value.trim();
      if (v && !/^https:\/\//i.test(v)) { url.value = r.hudl || ""; mostraAvviso("Incolla un link che inizia con https://"); return; }
      r.hudl = v;
      Partite.salva(r);
      mostra();
    });
    hudl.appendChild(url);
    if (rec.hudl) hudl.appendChild(bottone("Apri Hudl ↗", "piani-mini", () => apriHudl(rec.hudl)));
    righe.appendChild(hudl);
    box.appendChild(righe);
    return box;
  }

  function caricaFile(rec) {
    const etichetta = el("label", "quiz-pieno scout-carica");
    etichetta.textContent = "📁 Carica il video dal computer…";
    const input = el("input");
    input.type = "file";
    input.accept = "video/*";
    input.hidden = true;
    input.disabled = !puoModificare();
    input.addEventListener("change", async () => {
      const file = input.files[0];
      if (!file) return;
      etichetta.textContent = `Copio «${file.name}» (${VideoLocali.gb(file.size)})… può volerci un minuto`;
      etichetta.classList.add("in-corso");
      try {
        await VideoLocali.salva(rec.id, file, { record: rec.id });
        const r = Partite.trova(rec.id);
        r.video = { nome: file.name, dimensione: file.size };
        Partite.salva(r);
        videoCaricato = null;
        mostra();
        mostraAvviso("Video pronto: guardalo e segna le azioni");
      } catch (e) {
        etichetta.textContent = "📁 Carica il video dal computer…";
        etichetta.classList.remove("in-corso");
        mostraAvviso(e.message || "Non sono riuscito a copiare il video");
      }
    });
    etichetta.appendChild(input);
    return etichetta;
  }

  async function caricaVideo(id) {
    videoCaricato = id;
    const blob = await VideoLocali.carica(id);
    if (videoCaricato !== id) return;
    if (urlVideo) URL.revokeObjectURL(urlVideo);
    urlVideo = blob ? URL.createObjectURL(blob) : null;
    player.src = urlVideo || "";
    if (revisione) avviaClip();
  }
  function scollegaVideo() {
    if (player) { player.pause(); player.removeAttribute("src"); player.load(); }
    if (urlVideo) URL.revokeObjectURL(urlVideo);
    urlVideo = null;
    videoCaricato = null;
  }

  // Hudl in una finestra accanto (metà destra dello schermo)
  function apriHudl(url) {
    const w = Math.round(screen.availWidth / 2), h = screen.availHeight;
    window.open(url, "hudl-scouting", `width=${w},height=${h},left=${screen.availWidth - w},top=0`);
  }

  /* ---------- Segnare un'azione: i chip ---------- */
  function moduloAzione(rec) {
    const box = el("div", "scout-modulo");
    const tocca = () => { if (player && !player.paused && VideoLocali.presente(rec.id)) player.pause(); }; // si segna a video fermo
    const gruppo = (titolo, voci, campo) => {
      const g = el("div", "scout-gruppo");
      g.appendChild(el("span", "scout-etichetta", titolo));
      const chips = el("div", "scout-chips");
      for (const [id, testo] of voci) {
        const b = bottone(testo, "scout-chip" + (f[campo] === id ? " attivo" : ""), () => {
          tocca();
          f[campo] = f[campo] === id ? null : id;
          aggiornaChip(box);
        });
        b.dataset.campo = campo;
        b.dataset.valore = id;
        chips.appendChild(b);
      }
      g.appendChild(chips);
      return g;
    };
    // Down e distanza
    const dd = el("div", "scout-gruppo");
    dd.appendChild(el("span", "scout-etichetta", "Down e distanza"));
    const riga = el("div", "scout-chips");
    for (const d of [1, 2, 3, 4]) {
      const b = bottone(`${d}°`, "scout-chip" + (f.down === d ? " attivo" : ""), () => { tocca(); f.down = f.down === d ? null : d; aggiornaChip(box); });
      b.dataset.campo = "down";
      b.dataset.valore = d;
      riga.appendChild(b);
    }
    const dist = el("input", "scout-distanza");
    dist.type = "number";
    dist.min = 1;
    dist.max = 99;
    dist.placeholder = "& …";
    dist.value = f.distanza || "";
    dist.setAttribute("aria-label", "Distanza (yarde)");
    dist.addEventListener("input", () => { tocca(); f.distanza = parseInt(dist.value, 10) || null; });
    riga.appendChild(dist);
    for (const v of [1, 2, 5, 10]) riga.appendChild(bottone(`&${v}`, "scout-chip piccolo", () => { tocca(); f.distanza = v; dist.value = v; }));
    dd.appendChild(riga);
    box.appendChild(dd);
    box.appendChild(gruppo("Zona", DIFESE.zone.map((z) => [z.id, z.nome]), "zona"));
    // Fronte (con quelli scritti a mano)
    const gf = gruppo("Fronte", Scout.fronti(idPb).map((x) => [x, Scout.nomeFronte(x)]), "fronte");
    const altro = el("input", "scout-altro");
    altro.placeholder = "Altro…";
    altro.maxLength = 16;
    altro.setAttribute("aria-label", "Altro fronte");
    altro.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const v = altro.value.trim();
      if (!v) return;
      f.fronte = DIFESE.fronti.includes(v) ? v : "x:" + v;
      mostra();
    });
    gf.querySelector(".scout-chips").appendChild(altro);
    if (f.fronte && f.fronte.startsWith("x:") && !Scout.fronti(idPb).includes(f.fronte)) {
      const b = bottone(Scout.nomeFronte(f.fronte), "scout-chip attivo", () => { f.fronte = null; mostra(); });
      gf.querySelector(".scout-chips").insertBefore(b, altro);
    }
    box.appendChild(gf);
    box.appendChild(gruppo("Safety alte (prima dello snap)", [["0", "Nessuna"], ["1", "1 alta"], ["2", "2 alte"]], "guscio"));
    box.appendChild(gruppo("Copertura", [...DIFESE.coperture.map((c) => [c.id, c.nome]), ["?", "Non chiara"]], "copertura"));
    box.appendChild(gruppo("Pressione", DIFESE.pressioni.map((p) => [p.id, p.nome]), "pressione"));
    box.appendChild(gruppo("Attacco davanti (facoltativo)", DIFESE.attacchi.map((a) => [a.id, a.nome]), "contro"));
    // Nota, momento e Aggiungi
    const fondo = el("div", "scout-fondo");
    const nota = el("input", "scout-nota");
    nota.placeholder = "Nota (es. il SS scende nel box)";
    nota.maxLength = 120;
    nota.value = f.nota || "";
    nota.addEventListener("input", () => { f.nota = nota.value; });
    nota.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); aggiungi(); } });
    fondo.appendChild(nota);
    if (VideoLocali.presente(rec.id)) {
      fondo.appendChild(el("span", "scout-adesso", `⏱ ${minuti(player ? player.currentTime : 0)}`));
    } else {
      const m = el("input", "scout-minuto");
      m.placeholder = "Minuto 12:34";
      m.value = f.minuto || "";
      m.setAttribute("aria-label", "Minuto del video");
      m.addEventListener("input", () => { f.minuto = m.value; });
      fondo.appendChild(m);
    }
    fondo.appendChild(bottone(modificaId ? "Salva modifica" : "＋ Aggiungi azione", "quiz-pieno", aggiungi, "Invio"));
    if (modificaId) fondo.appendChild(bottone("Annulla", "quiz-secondario", () => { modificaId = null; f = formVuota(f); mostra(); }));
    box.appendChild(fondo);
    return box;
  }

  function aggiornaChip(box) {
    box.querySelectorAll(".scout-chip[data-campo]").forEach((b) => {
      const v = b.dataset.campo === "down" ? +b.dataset.valore : b.dataset.valore;
      b.classList.toggle("attivo", f[b.dataset.campo] === v);
    });
  }

  function aggiungi() {
    const rec = idVideo && Partite.trova(idVideo);
    if (!rec || !puoModificare()) return;
    if (!f.fronte && !f.copertura && !f.pressione && !f.guscio && !f.nota) { mostraAvviso("Segna almeno fronte, safety alte, copertura o pressione"); return; }
    const qui = VideoLocali.presente(rec.id) && player && player.src;
    const azione = {
      down: f.down, distanza: f.distanza, zona: f.zona, fronte: f.fronte, guscio: f.guscio, copertura: f.copertura,
      pressione: f.pressione, contro: f.contro, nota: (f.nota || "").trim().slice(0, 120),
    };
    if (modificaId) {
      const a = rec.azioni.find((x) => x.id === modificaId);
      if (a) Object.assign(a, azione, f.minuto && !qui ? { t: leggiMinuti(f.minuto) } : {});
      modificaId = null;
    } else {
      azione.id = "a_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      azione.t = qui ? Math.round(player.currentTime * 10) / 10 : leggiMinuti(f.minuto);
      rec.azioni = [...(rec.azioni || []), azione];
    }
    Partite.salva(rec);
    f = formVuota(f); // zona, fronte e attacco davanti restano: spesso non cambiano
    mostra();
    if (player && qui && player.paused) player.play().catch(() => {});
  }

  /* ---------- Le azioni del video ---------- */
  function testoAzione(a) {
    const parti = [];
    if (a.down) parti.push(`${a.down}°${a.distanza ? ` & ${a.distanza}` : ""}`);
    if (a.zona && a.zona !== "campo") parti.push((DIFESE.zone.find((z) => z.id === a.zona) || {}).nome);
    if (a.fronte) parti.push(Scout.nomeFronte(a.fronte));
    if (a.copertura) parti.push(a.copertura === "?" ? "copertura ?" : Scout.nomeCopertura(a.copertura));
    if (a.guscio != null && a.guscio !== "") parti.push(Scout.NOMI_GUSCIO[a.guscio]);
    if (a.box != null) parti.push(`box ${a.box}`);
    if (a.pressione) parti.push((DIFESE.pressioni.find((p) => p.id === a.pressione) || {}).nome);
    if (a.contro) parti.push(`vs ${(DIFESE.attacchi.find((x) => x.id === a.contro) || {}).nome}`);
    return parti.join(" · ");
  }

  function elencoAzioni(rec) {
    const box = el("div", "scout-azioni");
    const azioni = rec.azioni || [];
    box.appendChild(el("h3", "", `Azioni di questo video · ${azioni.length}`));
    if (!azioni.length) box.appendChild(el("p", "piani-nota", "Guarda un'azione, mettila in pausa allo snap, tocca i chip e premi «＋ Aggiungi azione» (o Invio)."));
    const qui = VideoLocali.presente(rec.id);
    [...azioni].reverse().forEach((a) => {
      const n = azioni.indexOf(a) + 1;
      const riga = el("div", "scout-azione" + (a.id === modificaId ? " in-modifica" : ""));
      riga.appendChild(el("span", "scout-n", String(n)));
      if (a.t != null) {
        const t = qui ? bottone(`▶ ${minuti(a.t)}`, "scout-tempo", () => guarda(a, rec.id), "Rivedi l'azione") : el("span", "scout-tempo", minuti(a.t));
        riga.appendChild(t);
      }
      const testi = el("span", "scout-testi");
      testi.appendChild(el("span", "", testoAzione(a) || "—"));
      if (a.nota) testi.appendChild(el("small", "", a.nota));
      if (a.auto) testi.appendChild(el("small", "scout-auto-segno", a.fiducia === "alta" ? "🤖 letta dall'analisi automatica" : "🤖 letta dall'analisi automatica · da controllare"));
      riga.appendChild(testi);
      if (puoModificare()) {
        riga.appendChild(bottone("✎", "piani-togli", () => {
          modificaId = a.id;
          f = { down: a.down || null, distanza: a.distanza || null, zona: a.zona || null, fronte: a.fronte || null, guscio: a.guscio ?? null, copertura: a.copertura || null,
            pressione: a.pressione || null, contro: a.contro || null, nota: a.nota || "", minuto: a.t != null ? minuti(a.t) : "" };
          mostra();
        }, "Correggi"));
        riga.appendChild(bottone("✕", "piani-togli", () => {
          const r = Partite.trova(rec.id);
          const prima = JSON.stringify(r.azioni);
          r.azioni = r.azioni.filter((x) => x.id !== a.id);
          Partite.salva(r);
          mostra();
          mostraAvviso(`Azione ${n} tolta`, () => { const r2 = Partite.trova(rec.id); r2.azioni = JSON.parse(prima); Partite.salva(r2); mostra(); });
        }, "Togli"));
      }
      box.appendChild(riga);
    });
    if (proprietario()) {
      const via = bottone("Elimina questo video e le sue azioni…", "quiz-link distruttivo", async () => {
        if (via.dataset.conferma !== "1") { via.dataset.conferma = "1"; via.textContent = "Sicuro? Clicca di nuovo"; return; }
        if (videoCaricato === rec.id) scollegaVideo();
        await VideoLocali.elimina(rec.id).catch(() => {});
        try { await Partite.elimina(rec.id); } catch (e) { mostraAvviso(e.message); }
        idVideo = null;
        if (!Scout.video(idPb, avv).length) avv = null;
        mostra();
      });
      box.appendChild(via);
    }
    return box;
  }

  /* ---------- Rivedere le azioni (una o in fila) ---------- */
  function guarda(a, idRec) {
    revisione = { titolo: "Azione", azioni: [{ ...a, video: idRec }], i: 0 };
    if (idVideo !== idRec) { idVideo = idRec; mostra(); } else { mostra(); avviaClip(); }
  }
  function rivedi(titolo, azioni) {
    const conVideo = azioni.filter((a) => a.t != null && VideoLocali.presente(a.video));
    if (!conVideo.length) {
      mostraAvviso(azioni.some((a) => a.t != null) ? "I video di queste azioni non sono su questo computer" : "Queste azioni non hanno il momento del video");
      return;
    }
    revisione = { titolo, azioni: conVideo, i: 0 };
    const primo = conVideo[0].video;
    if (idVideo !== primo) { idVideo = primo; mostra(); } else { mostra(); avviaClip(); }
  }
  function avviaClip() {
    if (!revisione || !player) return;
    const a = revisione.azioni[revisione.i];
    if (!a) { revisione = null; mostra(); return; }
    if (videoCaricato !== a.video) { idVideo = a.video; mostra(); return; } // caricaVideo richiama avviaClip
    const parti = () => { player.currentTime = Math.max(0, a.t - 2); player.play().catch(() => {}); };
    if (player.readyState >= 1) parti(); else player.addEventListener("loadedmetadata", parti, { once: true });
    const b = document.querySelector("#scout-pc .scout-revisione-testo");
    if (b) b.textContent = `${revisione.titolo} · ${revisione.i + 1} di ${revisione.azioni.length} · ${testoAzione(a)}`;
  }
  // Ogni azione dura 10 secondi (2 prima del momento segnato, 8 dopo), poi la prossima
  function seguiRevisione() {
    if (!revisione || player.paused) return;
    const a = revisione.azioni[revisione.i];
    if (a && player.currentTime >= a.t + 8) {
      if (revisione.i < revisione.azioni.length - 1) { revisione.i++; avviaClip(); } else { player.pause(); }
    }
  }
  function bannerRevisione() {
    const b = el("div", "scout-revisione");
    b.appendChild(bottone("◀", "piani-mini", () => { if (revisione.i > 0) { revisione.i--; avviaClip(); } }, "Azione prima"));
    b.appendChild(el("span", "scout-revisione-testo", ""));
    b.appendChild(bottone("▶", "piani-mini", () => { if (revisione.i < revisione.azioni.length - 1) { revisione.i++; avviaClip(); } }, "Azione dopo"));
    b.appendChild(bottone("✕", "piani-mini", () => { revisione = null; player.pause(); mostra(); }, "Basta"));
    setTimeout(() => { const t = b.querySelector(".scout-revisione-testo"); const a = revisione && revisione.azioni[revisione.i]; if (t && a) t.textContent = `${revisione.titolo} · ${revisione.i + 1} di ${revisione.azioni.length} · ${testoAzione(a)}`; });
    return b;
  }

  /* ---------- Il report ---------- */
  function report() {
    const t = Scout.tendenze(idPb, avv);
    const box = el("div", "scout-report");
    box.appendChild(el("h3", "", `Report · ${t.n} ${t.n === 1 ? "azione" : "azioni"} da ${t.video.length} video`));
    if (!t.n) {
      box.appendChild(el("p", "piani-nota", "Qui compaiono le tendenze appena segni le prime azioni: per ogni situazione la copertura più usata, quanto mandano il blitz, il fronte."));
      return box;
    }
    // Le frasi
    const ul = el("ul", "scout-frasi");
    for (const fr of t.frasi) {
      const li = el("li");
      const d = fr.fascia ? t.perFascia.get(fr.fascia) : fr.contro ? t.perAttacco.get(fr.contro) : t.totale;
      li.appendChild(bottone(fr.testo, "scout-frase", () => rivedi(fr.testo.split(":")[0], d.azioni), "Rivedi queste azioni in fila"));
      ul.appendChild(li);
    }
    if (!t.frasi.length) ul.appendChild(el("li", "piani-nota", "Servono almeno 3 azioni in una situazione per dire qualcosa."));
    box.appendChild(ul);

    // Tabella per situazione
    const tab = el("table", "report-tabella scout-tabella");
    const testa = el("tr");
    for (const x of ["Situazione", "Azioni", "Copertura più usata", "Safety alte", "Blitz", "Fronte"]) testa.appendChild(el("th", "", x));
    tab.appendChild(testa);
    const riga = (nome, d, click) => {
      const tr = el("tr", click ? "cliccabile" : "");
      const c = Scout.prima(d.cop), fr = Scout.prima(d.fronti);
      tr.appendChild(el("td", "", nome));
      tr.appendChild(el("td", "", String(d.n)));
      tr.appendChild(el("td", "", c ? `${Scout.nomeCopertura(c[0])} · ${Scout.pct(c[1], d.copN)}%` : "—"));
      const g = Scout.prima(d.gusci);
      tr.appendChild(el("td", "", g ? `${g[0]} · ${Scout.pct(g[1], d.gusciN)}%` : "—"));
      tr.appendChild(el("td", "", d.pressN ? `${Scout.pct(d.blitz, d.pressN)}%` : "—"));
      tr.appendChild(el("td", "", fr ? `${Scout.nomeFronte(fr[0])} · ${Scout.pct(fr[1], d.frontiN)}%` : "—"));
      if (click) { tr.title = "Rivedi queste azioni in fila"; tr.addEventListener("click", click); }
      tab.appendChild(tr);
    };
    riga("Tutte", t.totale, () => rivedi("Tutte", t.totale.azioni));
    for (const [fa, d] of t.perFascia) riga(Scout.nomeFascia(fa), d, () => rivedi(Scout.nomeFascia(fa), d.azioni));
    const wrap = el("div", "report-tabella-box");
    wrap.appendChild(tab);
    box.appendChild(wrap);

    // Coperture: barre
    if (t.totale.copN) {
      box.appendChild(el("h4", "", "Coperture"));
      for (const [id, k] of [...t.totale.cop.entries()].sort((a, b) => b[1] - a[1])) {
        const r = el("div", "scout-barra");
        r.appendChild(el("span", "", Scout.nomeCopertura(id)));
        const b = el("span", "scout-barra-piena");
        const p = el("span");
        p.style.width = `${Scout.pct(k, t.totale.copN)}%`;
        b.appendChild(p);
        r.appendChild(b);
        r.appendChild(el("small", "", `${Scout.pct(k, t.totale.copN)}% · ${k}`));
        box.appendChild(r);
      }
    }
    // Contro l'attacco che avevano davanti
    if (t.perAttacco.size) {
      const tab2 = el("table", "report-tabella scout-tabella");
      const h = el("tr");
      for (const x of ["Attacco davanti", "Azioni", "Copertura più usata", "Blitz"]) h.appendChild(el("th", "", x));
      tab2.appendChild(h);
      for (const [id, d] of t.perAttacco) {
        const tr = el("tr", "cliccabile");
        const c = Scout.prima(d.cop);
        const nome = (DIFESE.attacchi.find((x) => x.id === id) || {}).nome;
        tr.append(el("td", "", nome), el("td", "", String(d.n)), el("td", "", c ? `${Scout.nomeCopertura(c[0])} · ${Scout.pct(c[1], d.copN)}%` : "—"), el("td", "", d.pressN ? `${Scout.pct(d.blitz, d.pressN)}%` : "—"));
        tr.addEventListener("click", () => rivedi(`Contro ${nome}`, d.azioni));
        tab2.appendChild(tr);
      }
      const w2 = el("div", "report-tabella-box");
      w2.appendChild(tab2);
      box.appendChild(w2);
    }
    box.appendChild(el("p", "piani-nota", "Con meno di 3 azioni in una situazione le percentuali dicono poco. Il piano partita vs " + avv + " usa queste tendenze per «✨ Suggerisci»."));
    return box;
  }

  /* ---------- Tasti ---------- */
  function tasti(e) {
    const velo = document.getElementById("scout-pc");
    if (!velo || velo.hidden) return;
    // Una finestra aperta sopra («Cosa batte cosa», analisi automatica): i tasti sono suoi
    if (["contro-pc", "auto-pc"].some((id) => { const x = document.getElementById(id); return x && !x.hidden; })) return;
    e.stopPropagation(); // niente scorciatoie dell'editor sotto
    if (e.defaultPrevented) return; // l'ha già gestito una casella (es. Invio nella nota)
    const scrivendo = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    if (e.key === "Escape") {
      e.preventDefault();
      if (scrivendo) { document.activeElement.blur(); return; }
      if (revisione) { revisione = null; if (player) player.pause(); mostra(); return; }
      if (modificaId) { modificaId = null; f = formVuota(f); mostra(); return; }
      if (avv) { avv = null; if (player) player.pause(); mostra(); return; }
      chiudi();
      return;
    }
    if (scrivendo || !avv) return;
    const conVideo = player && player.src && player.parentNode;
    if (e.key === " " && conVideo) { e.preventDefault(); if (player.paused) player.play().catch(() => {}); else player.pause(); return; }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && conVideo) {
      e.preventDefault();
      player.currentTime = Math.max(0, player.currentTime + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 5));
      return;
    }
    if (["1", "2", "3", "4"].includes(e.key) && puoModificare()) {
      e.preventDefault();
      const d = +e.key;
      f.down = f.down === d ? null : d;
      if (player && !player.paused) player.pause();
      const box = document.querySelector("#scout-pc .scout-modulo");
      if (box) aggiornaChip(box);
      return;
    }
    if (e.key === "Enter" && puoModificare() && (!e.target.closest("button") || e.target.closest(".scout-chip"))) { e.preventDefault(); aggiungi(); }
  }

  return { apri, chiudi };
})();

/* ==========================================================================
   «FUNZIONA CONTRO»: quali difese batte ogni schema d'attacco
   schema.contro = ["c1", "c3", "blitz", "f:4-3"]
   - nel pannello dello schema (card «Funziona contro»);
   - in una tabella con tutti gli schemi («🆚 Cosa batte cosa»).
   ========================================================================== */
const ControPC = (() => {
  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const voci = (idPb) => [
    ...DIFESE.coperture.map((c) => ({ id: c.id, sigla: c.sigla, nome: c.nome, gruppo: "Coperture" })),
    { id: "blitz", sigla: "BLZ", nome: "Blitz", gruppo: "Coperture" },
    ...Scout.fronti(idPb).map((x) => ({ id: "f:" + x, sigla: Scout.nomeFronte(x), nome: `Fronte ${Scout.nomeFronte(x)}`, gruppo: "Fronti" })),
  ];
  const leggibile = () => typeof modificheVietate === "function" && modificheVietate();

  function commuta(s, id) {
    s.contro = s.contro || [];
    if (s.contro.includes(id)) s.contro = s.contro.filter((x) => x !== id);
    else s.contro = [...s.contro, id];
    if (!s.contro.length) delete s.contro;
  }

  // Card nel pannello dello schema (solo attacco)
  function mostra() {
    const box = document.getElementById("pannello-contro");
    const titolo = document.getElementById("titolo-contro");
    if (!box || !schemaCorrente) return;
    const ok = schemaCorrente.lato === "attacco";
    box.hidden = titolo.hidden = !ok;
    if (!ok) return;
    box.innerHTML = "";
    const sola = leggibile();
    const v = voci(playbookCorrente && playbookCorrente.id);
    for (const gruppo of ["Coperture", "Fronti"]) {
      const g = el("div", "contro-gruppo");
      g.appendChild(el("span", "scout-etichetta", gruppo === "Coperture" ? "Batte le coperture" : "Corsa: funziona contro i fronti"));
      const chips = el("div", "scout-chips");
      for (const x of v.filter((y) => y.gruppo === gruppo)) {
        const attivo = (schemaCorrente.contro || []).includes(x.id);
        if (sola && !attivo) continue;
        const b = el("button", "scout-chip piccolo" + (attivo ? " attivo" : ""), x.sigla);
        b.type = "button";
        b.title = x.nome;
        b.disabled = sola;
        b.addEventListener("click", () => { commuta(schemaCorrente, x.id); salvaTraPoco(); mostra(); });
        chips.appendChild(b);
      }
      g.appendChild(chips);
      box.appendChild(g);
    }
    if (!sola) {
      const link = el("button", "btn-mini", "🆚 Tabella per tutti gli schemi…");
      link.type = "button";
      link.addEventListener("click", () => apriTabella(Playbook.trova(playbookCorrente.id) || playbookCorrente));
      box.appendChild(link);
    }
  }

  /* ---------- Tabella «Cosa batte cosa» ---------- */
  let cerca = "", idPbT = null;
  function finestra() {
    let velo = document.getElementById("contro-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "contro-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio piani-foglio aperto contro-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo", "🆚 Cosa batte cosa"));
      const x = el("button", "quiz-chiudi", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Chiudi");
      x.addEventListener("click", chiudiTabella);
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudiTabella(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); chiudiTabella(); }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }
  function apriTabella(pb) {
    if (!pb) return;
    idPbT = pb.id;
    const velo = finestra();
    velo.hidden = false;
    velo.style.zIndex = 450; // sopra lo scouting
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostraTabella();
  }
  function chiudiTabella() {
    const velo = document.getElementById("contro-pc");
    if (!velo || velo.hidden) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
    if (schemaCorrente) ridisegna();
  }

  function mostraTabella() {
    const corpo = finestra().querySelector(".quiz-corpo");
    const scorri = [corpo.scrollTop, (corpo.querySelector(".contro-tabella-box") || {}).scrollLeft || 0];
    corpo.innerHTML = "";
    const sola = Playbook.permesso(idPbT) === "lettura" || CODICE_VISTA;
    corpo.appendChild(el("p", "piani-nota", "Spunta contro quali coperture funziona ogni schema di passaggio, e contro quali fronti ogni corsa. Il piano partita lo usa con lo scouting: se l'avversario gioca Cover 1 sul 3° & lungo, «✨ Suggerisci» mette prima gli schemi che battono la Cover 1."));
    const c = el("input", "piani-cerca contro-cerca");
    c.type = "search";
    c.placeholder = "Cerca uno schema…";
    c.value = cerca;
    c.addEventListener("input", () => { cerca = c.value; disegna(); });
    corpo.appendChild(c);
    const wrap = el("div", "contro-tabella-box");
    corpo.appendChild(wrap);
    const v = voci(idPbT);
    const disegna = () => {
      wrap.innerHTML = "";
      const t = cerca.trim().toLowerCase();
      const schemi = Dati.tutti().filter((s) => s.playbook === idPbT && s.lato === "attacco" && !s.bozza && (!t || (s.nome || "").toLowerCase().includes(t)))
        .sort((a, b) => (a.chiamata || 9999) - (b.chiamata || 9999) || (a.nome || "").localeCompare(b.nome || ""));
      const tab = el("table", "contro-tabella");
      const h = el("tr");
      h.appendChild(el("th", "contro-nome", "Schema"));
      for (const x of v) { const th = el("th", x.gruppo === "Fronti" ? "fronte" : "", x.sigla); th.title = x.nome; h.appendChild(th); }
      tab.appendChild(h);
      for (const s0 of schemi) {
        const tr = el("tr");
        const cat = categoriaDi(s0);
        const nome = el("td", "contro-nome");
        nome.appendChild(el("span", "", `${s0.chiamata ? s0.chiamata + " · " : ""}${s0.nome || "Senza nome"}`));
        nome.appendChild(el("small", "", [nomeFormazione(s0), cat ? `${cat.icona} ${cat.nome}` : ""].filter(Boolean).join(" · ")));
        tr.appendChild(nome);
        for (const x of v) {
          const td = el("td", x.gruppo === "Fronti" ? "fronte" : "");
          const b = el("button", "contro-cella" + ((s0.contro || []).includes(x.id) ? " attivo" : ""), (s0.contro || []).includes(x.id) ? "✓" : "");
          b.type = "button";
          b.title = `${s0.nome}: ${x.nome}`;
          b.disabled = sola;
          b.addEventListener("click", () => {
            const s = schemaCorrente && schemaCorrente.id === s0.id ? schemaCorrente : Dati.trova(s0.id);
            if (!s) return;
            commuta(s, x.id);
            Dati.salva(s);
            s0.contro = s.contro;
            b.classList.toggle("attivo", (s.contro || []).includes(x.id));
            b.textContent = (s.contro || []).includes(x.id) ? "✓" : "";
          });
          td.appendChild(b);
          tr.appendChild(td);
        }
        tab.appendChild(tr);
      }
      if (!schemi.length) wrap.appendChild(el("p", "piani-nota", "Nessuno schema d'attacco."));
      else wrap.appendChild(tab);
    };
    disegna();
    corpo.scrollTop = scorri[0];
    wrap.scrollLeft = scorri[1];
  }

  return { mostra, apriTabella };
})();
