/* ==========================================================================
   DEPTH CHART DA STAMPARE (galleria di stampa → «Depth chart»)
   --------------------------------------------------------------------------
   Tre stili:
   - "lati":     un foglio A4 per Attacco, uno per Difesa, uno per gli
                 special teams (le unità affiancate), caratteri grandi
   - "insieme":  Attacco e Difesa affiancati su un A4 orizzontale
                 (+ un foglio per gli special teams, se ci sono)
   - "rosa":     la rosa per numero, con dove gioca ognuno (per lo staff)
   Le caselle vuote restano righe libere: col depth chart ancora da fare
   esce un modulo da compilare a mano. Dati e posti: depth.js.
   ========================================================================== */
function costruisciDepthChart(opzioni, contenitore) {
  const pb = Playbook.trova(playbookCorrente.id) || playbookCorrente;
  const schemi = schemiDelPlaybook().filter((s) => !s.bozza);
  const posti = Depth.postiDelPlaybook(pb, schemi);
  const stile = opzioni.stileDepth || "lati";
  const unita = UNITA_SPECIALI.map((u) => u.id).filter((g) => (posti.get(g) || []).length);
  if ((posti.get("speciali") || []).length) unita.push("speciali");
  const lati = ["attacco", "difesa"].filter((g) => (posti.get(g) || []).length);

  // Le pagine da fare: [ [gruppi], classe ]
  let fogli = [];
  if (stile === "rosa") fogli = [["rosa"]];
  else if (stile === "insieme") {
    if (lati.length) fogli.push(lati);
    if (unita.length) fogli.push(unita);
  } else {
    for (const g of lati) fogli.push([g]);
    if (unita.length) fogli.push(unita);
  }
  if (!fogli.length) fogli.push(["attacco"]); // playbook vuoto: un modulo da riempire
  if (opzioni.limite) fogli = fogli.slice(0, 1);
  const totale = fogli.length;
  const orizzontale = stile === "insieme";

  fogli.forEach((gruppi, n) => {
    const pag = elemento("section", `pagina-stampa pagina-depth${orizzontale ? " orizzontale" : ""}`);
    const titolo = gruppi[0] === "rosa" ? "Rosa"
      : gruppi.every((g) => g !== "attacco" && g !== "difesa") ? "Depth chart · Special teams"
      : `Depth chart · ${gruppi.map((g) => Depth.nomeGruppo(g)).join(" e ")}`;
    pag.appendChild(intestazione(`${titolo} · ${pb.nome}`, n + 1, totale));
    const corpo = elemento("div", "depth-stampa-corpo" + (gruppi.length > 1 ? " colonne-" + Math.min(gruppi.length, 3) : ""));
    if (gruppi[0] === "rosa") corpo.appendChild(tabellaRosa(pb));
    else for (const g of gruppi) corpo.appendChild(tabellaGruppo(pb, g, posti.get(g) || [], gruppi.length > 2, gruppi.length > 1));
    pag.appendChild(corpo);
    pag.appendChild(elemento("p", "depth-stampa-piede",
      `Aggiornato al ${new Date().toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })} · Le caselle vuote si compilano a mano`));
    contenitore.appendChild(pag);
  });
  return { titolo: `${pb.nome} - Depth chart`, pagine: totale, orizzontale, carta: "A4" };
}

// Una tabella: ruolo × titolare / 2ª linea / 3ª linea, divisa per reparto
function tabellaGruppo(pb, gruppo, posti, piccola, corto) {
  const box = elemento("div", "depth-stampa-gruppo" + (piccola ? " piccola" : ""));
  box.appendChild(elemento("h2", "", Depth.nomeGruppo(gruppo)));
  const t = elemento("table", "depth-stampa-tabella");
  const testa = elemento("tr");
  for (const x of ["Ruolo", "Titolare", "2ª linea", "3ª linea"]) testa.appendChild(elemento("th", "", x));
  t.appendChild(testa);
  const verso = gruppo === "attacco" || gruppo === "difesa" ? gruppo : versoUnita(gruppo);
  let reparto = null;
  const righe = posti.length ? posti : [];
  for (const p of righe) {
    const r = ruoloDi(verso, p.ruolo);
    if (r !== reparto && (gruppo === "attacco" || gruppo === "difesa")) {
      const tr = elemento("tr", "depth-stampa-reparto");
      const td = elemento("td", "", NOMI_RUOLI[r] || "Altri");
      td.colSpan = 4;
      tr.appendChild(td);
      t.appendChild(tr);
      reparto = r;
    }
    const tr = elemento("tr");
    // Nelle tabelle affiancate: «T sx» al posto di «T sinistro»
    tr.appendChild(elemento("td", "depth-stampa-ruolo", corto ? p.testo.replace(/ sinistro$/, " sx").replace(/ destro$/, " dx").replace(/° da sinistra$/, "°") : p.testo));
    for (let l = 1; l <= Depth.LIVELLI; l++) {
      const id = ((((pb.depth || {})[gruppo] || {})[p.chiave]) || [])[l - 1];
      const g = id && (pb.rosa || []).find((x) => x.id === id);
      const td = elemento("td", l === 1 ? "titolare" : "");
      if (g) {
        if (g.numero) td.appendChild(elemento("b", "", `#${g.numero}`));
        td.appendChild(document.createTextNode(g.nome ? ` ${g.nome}` : ""));
      }
      tr.appendChild(td);
    }
    t.appendChild(tr);
  }
  if (!righe.length) {
    for (let i = 0; i < 11; i++) {
      const tr = elemento("tr");
      for (let c = 0; c < 4; c++) tr.appendChild(elemento("td"));
      t.appendChild(tr);
    }
  }
  box.appendChild(t);
  return box;
}

// La rosa per numero, con dove gioca ognuno
function tabellaRosa(pb) {
  const box = elemento("div", "depth-stampa-gruppo");
  const usi = new Map();
  for (const [g, righe] of Object.entries(pb.depth || {})) {
    for (const [chiave, col] of Object.entries(righe)) {
      col.forEach((id, i) => {
        if (!id) return;
        if (!usi.has(id)) usi.set(id, []);
        usi.get(id).push({ testo: `${Depth.descriviPosto(chiave).testo}${g === "attacco" || g === "difesa" ? "" : ` (${Depth.nomeGruppo(g)})`}`, livello: i + 1, lato: g });
      });
    }
  }
  const rosa = [...(pb.rosa || [])].sort((a, b) => (+a.numero || 999) - (+b.numero || 999) || (a.nome || "").localeCompare(b.nome || ""));
  const t = elemento("table", "depth-stampa-tabella rosa");
  const testa = elemento("tr");
  for (const x of ["#", "Giocatore", "Attacco", "Difesa", "Special teams"]) testa.appendChild(elemento("th", "", x));
  t.appendChild(testa);
  for (const r of rosa) {
    const tr = elemento("tr");
    tr.appendChild(elemento("td", "depth-stampa-numero", r.numero || ""));
    tr.appendChild(elemento("td", "depth-stampa-nome", r.nome || ""));
    const suoi = usi.get(r.id) || [];
    for (const lato of ["attacco", "difesa", "speciali"]) {
      const td = elemento("td");
      const qui = suoi.filter((u) => (lato === "speciali" ? u.lato !== "attacco" && u.lato !== "difesa" : u.lato === lato));
      qui.sort((a, b) => a.livello - b.livello).forEach((u, i) => {
        if (i) td.appendChild(document.createTextNode(", "));
        const s = elemento(u.livello === 1 ? "b" : "span", "", u.testo + (u.livello > 1 ? ` ${u.livello}ª` : ""));
        td.appendChild(s);
      });
      tr.appendChild(td);
    }
    t.appendChild(tr);
  }
  for (let i = rosa.length; i < Math.max(rosa.length + 4, 20); i++) { // righe libere per chi manca
    const tr = elemento("tr");
    for (let c = 0; c < 5; c++) tr.appendChild(elemento("td"));
    t.appendChild(tr);
  }
  box.appendChild(t);
  return box;
}
