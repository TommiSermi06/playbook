/* ==========================================================================
   PARTITE SUL COMPUTER: il report delle partite segnate dal telefono
   --------------------------------------------------------------------------
   Menu ⋯ del playbook → «Partite e statistiche…»: la stagione intera o una
   partita alla volta (stesso report del telefono, partite.js). Le partite
   si segnano dal telefono, a bordo campo (mobile/gara.js).
   ========================================================================== */
const PartitePC = (() => {
  let pb = null, scelta = null; // scelta: null = stagione, altrimenti id della partita

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const dataBreve = (iso) => {
    const d = new Date((iso || "") + "T12:00:00");
    return isNaN(d) ? iso || "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" });
  };
  const titolo = (p) => (p.avversario ? `vs ${p.avversario}` : "Partita");

  function finestra() {
    let velo = document.getElementById("partite-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "partite-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio largo");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo"));
      const x = el("button", "quiz-chiudi", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Chiudi");
      x.addEventListener("click", chiudi);
      testa.appendChild(x);
      foglio.appendChild(testa);
      foglio.appendChild(el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); chiudi(); }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apri(playbook) {
    pb = playbook;
    scelta = null;
    const velo = finestra();
    velo.querySelector(".quiz-titolo").textContent = `📊 Partite · ${pb.nome}`;
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostra();
    // Le partite segnate dal telefono
    Partite.scarica(pb.id).then(() => { if (!velo.hidden && pb === playbook) mostra(); })
      .catch((errore) => { if (!velo.hidden) mostra(errore.message); });
  }

  function chiudi() {
    const velo = document.getElementById("partite-pc");
    if (!velo) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  const puoSegnare = () => typeof Playbook === "undefined" || ["proprietario", "modifica"].includes(Playbook.permesso(pb.id));

  // «＋ Aggiungi dal foglio»: la partita scritta a mano (foglio-partita.js)
  function aggiungiDalFoglio() {
    const velo = finestra();
    velo.querySelector(".quiz-titolo").textContent = `✍️ Partita dal foglio · ${pb.nome}`;
    ImportaFoglio.apri(pb, velo.querySelector(".quiz-corpo"), (p) => {
      velo.querySelector(".quiz-titolo").textContent = `📊 Partite · ${pb.nome}`;
      if (p) scelta = p.id;
      mostra();
    });
  }

  function mostra(errore = "") {
    const corpo = finestra().querySelector(".quiz-corpo");
    corpo.innerHTML = "";
    const lista = Partite.delPlaybook(pb.id);
    if (errore) corpo.appendChild(el("p", "quiz-errore", errore));
    const barra = el("div", "partite-barra");
    if (puoSegnare()) {
      const b = el("button", "quiz-pieno", "＋ Aggiungi dal foglio");
      b.type = "button";
      b.addEventListener("click", aggiungiDalFoglio);
      barra.appendChild(b);
    }
    barra.appendChild(el("span", "suggerimento", "Il foglio da compilare a mano si stampa da 🖨 Stampa → «Foglio partita»."));
    corpo.appendChild(barra);
    if (!lista.length) {
      corpo.appendChild(el("p", "quiz-testo",
        "Ancora nessuna partita. Si segnano dal telefono, a bordo campo (playbook → «Partita» → «▶︎ Nuova partita»), oppure su carta col «Foglio partita» e poi qui con «＋ Aggiungi dal foglio». Down, distanza e posizione si calcolano da soli; qui vedrai il report di ogni partita e della stagione."));
      return;
    }
    if (scelta && !lista.some((p) => p.id === scelta)) scelta = null;

    // Stagione o una partita
    const scelte = el("div", "partite-scelte");
    const pillola = (testo, id) => {
      const b = el("button", "partite-pillola" + (scelta === id ? " attiva" : ""), testo);
      b.type = "button";
      b.addEventListener("click", () => { scelta = id; mostra(); });
      scelte.appendChild(b);
    };
    pillola(`Stagione · ${lista.length} ${lista.length === 1 ? "partita" : "partite"}`, null);
    for (const p of lista) pillola(`${p.daFoglio ? "✍️ " : ""}${titolo(p)} · ${dataBreve(p.data)}${p.chiusa ? "" : " · in corso"}`, p.id);
    corpo.appendChild(scelte);

    const partite = scelta ? lista.filter((p) => p.id === scelta) : lista;
    const box = el("div", "report report-pc");
    corpo.appendChild(box);
    Partite.report(box, partite, { drive: Boolean(scelta), rosa: rosaDaSchemi(schemiDelPlaybook(pb.id)) });

    if (scelta && !pb.proprietario) {
      const p = partite[0];
      const via = el("button", "quiz-link distruttivo", "Elimina questa partita…");
      via.type = "button";
      via.addEventListener("click", async () => {
        if (via.dataset.conferma !== "1") { via.dataset.conferma = "1"; via.textContent = `Sicuro? Clicca di nuovo per eliminare «${titolo(p)}» e tutte le sue azioni`; return; }
        try { await Partite.elimina(p.id); } catch (e) { via.textContent = e.message; return; }
        scelta = null;
        mostra();
      });
      corpo.appendChild(via);
    }
  }

  return { apri, chiudi };
})();
