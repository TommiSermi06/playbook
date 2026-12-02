/* ==========================================================================
   DEPTH CHART: titolari e riserve per ogni ruolo
   --------------------------------------------------------------------------
   Sta nel playbook (si salva e si condivide con lui, nessuno script SQL):
     pb.rosa  = [ { id: "r_…", numero: "12", nome: "Rossi" } ]
     pb.depth = { attacco: { "X": ["r_1", "r_7"], "T·<": ["r_3"] },
                  difesa: {…}, kickoff: {…}, punt: {…}, … }   (chiavi: vedi sotto)
   Il gruppo è il lato (attacco/difesa) o, negli special teams, l'unità.

   Il «posto» (slot) di una pedina è il suo ruolo; se nello stesso schema ci
   sono due pedine con lo stesso ruolo (es. due T) si distinguono per lato:
   "T·<" = a sinistra, "T·>" = a destra; tre o più: "C·1", "C·2"… da sinistra
   (il «·» separa: alcuni ruoli hanno già un numero, es. L1 negli special).

   Sulle pedine (pedine.js) compare il giocatore del depth chart quando la
   pedina non ha un numero/nome scritto a mano (quello vince sempre).
   La vista (questo dispositivo): titolari, 2ª linea, 3ª linea o solo ruoli.
   Usato da computer, telefono e stampa.
   ========================================================================== */
const LIVELLI_DEPTH = 3;

const Depth = (() => {
  const CHIAVE_VISTA = "playbook.vista-giocatori";
  const VISTE = ["1", "2", "3", "ruoli"];
  const NOMI_VISTA = { 1: "Titolari", 2: "2ª linea", 3: "3ª linea", ruoli: "Solo ruoli" };
  const daPedina = new WeakMap(); // pedina → { numero, nome, livello } (riempita da prepara)

  let vista = "1";
  try { const v = localStorage.getItem(CHIAVE_VISTA); if (VISTE.includes(v)) vista = v; } catch (e) { /* niente */ }

  function impostaVista(v) {
    if (!VISTE.includes(v)) return;
    vista = v;
    try { localStorage.setItem(CHIAVE_VISTA, v); } catch (e) { /* niente */ }
  }

  // Il gruppo del depth chart di uno schema
  function gruppoDi(schema) {
    if (!schema) return null;
    if (schema.lato !== "speciali") return schema.lato;
    return schema.categoria && typeof UNITA_SPECIALI !== "undefined" && UNITA_SPECIALI.some((u) => u.id === schema.categoria)
      ? schema.categoria : "speciali";
  }
  function nomeGruppo(gruppo) {
    if (gruppo === "attacco") return "Attacco";
    if (gruppo === "difesa") return "Difesa";
    const u = typeof UNITA_SPECIALI !== "undefined" && UNITA_SPECIALI.find((x) => x.id === gruppo);
    return u ? u.nome : "Special teams";
  }

  // I posti delle pedine di uno schema: Map(pedina → chiave)
  function posti(schema) {
    const perRuolo = new Map();
    for (const g of schema.giocatori || []) {
      const r = (g.etichetta || "?").trim() || "?";
      if (!perRuolo.has(r)) perRuolo.set(r, []);
      perRuolo.get(r).push(g);
    }
    const fuori = new Map();
    for (const [r, lista] of perRuolo) {
      if (lista.length === 1) { fuori.set(lista[0], r); continue; }
      const ordinati = [...lista].sort((a, b) => a.x - b.x);
      if (ordinati.length === 2) { fuori.set(ordinati[0], r + "·<"); fuori.set(ordinati[1], r + "·>"); continue; }
      ordinati.forEach((g, i) => fuori.set(g, r + "·" + (i + 1)));
    }
    return fuori;
  }

  // "T·<" → { ruolo: "T", testo: "T sinistro" }
  function dividiPosto(chiave) {
    const k = String(chiave), i = k.lastIndexOf("·");
    return i < 0 ? { ruolo: k, extra: "" } : { ruolo: k.slice(0, i), extra: k.slice(i + 1) };
  }
  function descriviPosto(chiave) {
    const { ruolo, extra } = dividiPosto(chiave);
    const testo = extra === "<" ? `${ruolo} sinistro` : extra === ">" ? `${ruolo} destro` : extra ? `${ruolo} ${extra}° da sinistra` : ruolo;
    return { ruolo, testo, ordine: extra === "<" ? 0 : extra === ">" ? 9 : extra ? +extra : 5 };
  }

  const pbDi = (schema) => (schema && schema.playbook && typeof Playbook !== "undefined" && Playbook.trova ? Playbook.trova(schema.playbook) : null);

  // Il giocatore in quel posto a quel livello (1 = titolare). Se la riserva
  // manca, gioca quello prima (in 2ª linea senza riserva resta il titolare).
  function giocatoreIn(pb, gruppo, chiave, livello) {
    const colonna = (((pb && pb.depth) || {})[gruppo] || {})[chiave] || [];
    const rosa = (pb && pb.rosa) || [];
    for (let l = livello; l >= 1; l--) {
      const id = colonna[l - 1];
      const r = id && rosa.find((x) => x.id === id);
      if (r) return { ...r, livello: l };
    }
    return null;
  }

  // Prima di disegnare uno schema: chi va su ogni pedina
  function prepara(schema) {
    if (!schema || !schema.giocatori) return;
    const pb = pbDi(schema);
    const vuoto = !pb || !pb.depth || vista === "ruoli";
    const gruppo = gruppoDi(schema);
    const mappa = vuoto ? null : posti(schema);
    for (const g of schema.giocatori) {
      const r = mappa && giocatoreIn(pb, gruppo, mappa.get(g), +vista);
      if (r) daPedina.set(g, r); else daPedina.delete(g);
    }
  }

  // Cosa scrivere su una pedina: { numero, nome } (vuoti = solo il ruolo)
  function suPedina(g) {
    if (vista === "ruoli") return { numero: "", nome: "" };
    if (g.numero || g.nome) return { numero: g.numero || "", nome: g.nome || "" }; // scritto a mano: vince
    const r = daPedina.get(g);
    return r ? { numero: r.numero || "", nome: r.nome || "" } : { numero: "", nome: "" };
  }
  const daDepth = (g) => (!g.numero && !g.nome && vista !== "ruoli" ? daPedina.get(g) || null : null);

  /* ---------- Modifiche (solo il proprietario del playbook) ---------- */
  const nuovoId = () => "r_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // Trova o aggiunge un giocatore alla rosa da {numero, nome}
  function giocatoreRosa(pb, numero, nome) {
    pb.rosa = pb.rosa || [];
    const n = pulisciNumero(numero), s = pulisciNome(nome);
    if (!n && !s) return null;
    let r = pb.rosa.find((x) => (n ? x.numero === n : !x.numero) && (s ? x.nome.toLowerCase() === s.toLowerCase() : true))
      || (n && !s && pb.rosa.find((x) => x.numero === n))
      || (!n && s && pb.rosa.find((x) => x.nome.toLowerCase() === s.toLowerCase()));
    if (!r) { r = { id: nuovoId(), numero: n, nome: s }; pb.rosa.push(r); }
    return r;
  }

  function assegna(pb, gruppo, chiave, livello, idGiocatore) {
    pb.depth = pb.depth || {};
    const g = (pb.depth[gruppo] = pb.depth[gruppo] || {});
    const col = (g[chiave] = (g[chiave] || []).slice());
    while (col.length < livello) col.push(null);
    col[livello - 1] = idGiocatore || null;
    while (col.length && !col[col.length - 1]) col.pop();
    if (col.length) g[chiave] = col; else delete g[chiave];
  }

  // Togli un giocatore dalla rosa (e da tutti i posti)
  function togliDallaRosa(pb, id) {
    pb.rosa = (pb.rosa || []).filter((r) => r.id !== id);
    for (const gruppo of Object.values(pb.depth || {})) {
      for (const [k, col] of Object.entries(gruppo)) {
        const nuova = col.map((x) => (x === id ? null : x));
        while (nuova.length && !nuova[nuova.length - 1]) nuova.pop();
        if (nuova.length) gruppo[k] = nuova; else delete gruppo[k];
      }
    }
  }

  /* I posti usati dagli schemi del playbook, per gruppo:
     Map(gruppo → [{ chiave, ruolo, testo, schemi }]) ordinati per reparto */
  function postiDelPlaybook(pb, schemi) {
    const fuori = new Map();
    for (const s of schemi) {
      const gruppo = gruppoDi(s);
      if (!fuori.has(gruppo)) fuori.set(gruppo, new Map());
      const m = fuori.get(gruppo);
      for (const chiave of posti(s).values()) {
        if (!m.has(chiave)) m.set(chiave, { chiave, ...descriviPosto(chiave), schemi: 0 });
        m.get(chiave).schemi++;
      }
    }
    // Anche i posti compilati che nessuno schema usa più (per poterli svuotare)
    for (const [gruppo, righe] of Object.entries((pb && pb.depth) || {})) {
      if (!fuori.has(gruppo)) fuori.set(gruppo, new Map());
      for (const chiave of Object.keys(righe)) {
        if (!fuori.get(gruppo).has(chiave)) fuori.get(gruppo).set(chiave, { chiave, ...descriviPosto(chiave), schemi: 0 });
      }
    }
    const ordineReparto = (gruppo, ruolo) => {
      const verso = gruppo === "attacco" || gruppo === "difesa" ? gruppo : (typeof versoUnita === "function" ? versoUnita(gruppo) : "attacco");
      const reparti = Object.keys((typeof RUOLI !== "undefined" && RUOLI[verso]) || {});
      const r = typeof ruoloDi === "function" ? ruoloDi(verso, ruolo) : "";
      const i = reparti.indexOf(r);
      return i < 0 ? 99 : i;
    };
    const ordinata = new Map();
    for (const [gruppo, m] of fuori) {
      ordinata.set(gruppo, [...m.values()].sort((a, b) =>
        ordineReparto(gruppo, a.ruolo) - ordineReparto(gruppo, b.ruolo) || a.ruolo.localeCompare(b.ruolo) || a.ordine - b.ordine));
    }
    return ordinata;
  }

  /* Dai numeri/nomi già scritti sulle pedine: per ogni posto, il giocatore
     più frequente diventa titolare, il secondo 2ª linea, ecc. Riempie solo
     i posti vuoti. Restituisce quanti posti ha compilato. */
  function daiNomiSullePedine(pb, schemi) {
    const conti = new Map(); // gruppo|chiave → Map(idRosa → n)
    for (const s of schemi) {
      const gruppo = gruppoDi(s);
      for (const [g, chiave] of posti(s)) {
        if (!g.numero && !g.nome) continue;
        const r = giocatoreRosa(pb, g.numero, g.nome);
        const k = gruppo + "|" + chiave;
        if (!conti.has(k)) conti.set(k, new Map());
        conti.get(k).set(r.id, (conti.get(k).get(r.id) || 0) + 1);
      }
    }
    let compilati = 0;
    for (const [k, m] of conti) {
      const [gruppo, chiave] = [k.slice(0, k.indexOf("|")), k.slice(k.indexOf("|") + 1)];
      if ((((pb.depth || {})[gruppo] || {})[chiave] || []).some(Boolean)) continue;
      const ordine = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, LIVELLI_DEPTH).map((x) => x[0]);
      ordine.forEach((id, i) => assegna(pb, gruppo, chiave, i + 1, id));
      compilati++;
    }
    return compilati;
  }

  /* Le pedine con scritto a mano lo STESSO giocatore che il depth chart ci
     metterebbe da titolare: si può togliere la scritta (resta uguale, ma
     da ora segue il depth chart). Restituisce [{ schema, pedine }] */
  function scritteDoppie(pb, schemi) {
    const fuori = [];
    for (const s of schemi) {
      const gruppo = gruppoDi(s);
      const pedine = [];
      for (const [g, chiave] of posti(s)) {
        if (!g.numero && !g.nome) continue;
        const r = giocatoreIn(pb, gruppo, chiave, 1);
        if (r && (r.numero || "") === (g.numero || "") && (r.nome || "").toLowerCase() === (g.nome || "").toLowerCase()) pedine.push(g);
      }
      if (pedine.length) fuori.push({ schema: s, pedine });
    }
    return fuori;
  }

  // Doppioni: lo stesso giocatore in due posti dello stesso gruppo e livello
  function doppioni(pb, gruppo) {
    const visti = new Map();
    for (const [chiave, col] of Object.entries(((pb && pb.depth) || {})[gruppo] || {})) {
      col.forEach((id, i) => {
        if (!id) return;
        const k = id + "|" + i;
        if (!visti.has(k)) visti.set(k, []);
        visti.get(k).push(chiave);
      });
    }
    return [...visti.entries()].filter(([, c]) => c.length > 1).map(([k, c]) => ({ id: k.split("|")[0], livello: +k.split("|")[1] + 1, posti: c }));
  }

  return {
    LIVELLI: LIVELLI_DEPTH, VISTE, NOMI_VISTA,
    get vista() { return vista; },
    impostaVista, gruppoDi, nomeGruppo, posti, dividiPosto, descriviPosto, giocatoreIn, prepara, suPedina, daDepth,
    giocatoreRosa, assegna, togliDallaRosa, postiDelPlaybook, daiNomiSullePedine, scritteDoppie, doppioni,
    attivo: (pb) => Boolean(pb && pb.depth && Object.values(pb.depth).some((g) => Object.keys(g).length)),
  };
})();
