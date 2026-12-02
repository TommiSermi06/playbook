/* ==========================================================================
   COMPITI DELLA LINEA (assegnazioni di blocco) — computer, telefono, stampa
   --------------------------------------------------------------------------
   Ogni uomo che blocca ha una REGOLA presa da un elenco (Zone a sinistra,
   Down, Pull, Slide…) e, se serve, una nota libera:
     giocatore.compito = { regola: "zona-sx", nota: "aiuta sul 3-tech" }
   Le PROTEZIONI hanno un nome e stanno nel playbook (come il depth chart):
     pb.protezioni = [ { id, nome, compiti: { "T·<": { regola, nota }, "C": {…} } } ]
     schema.protezione = id
   Le chiavi dei compiti di una protezione sono i POSTI di depth.js (il ruolo,
   e «sinistro / destro» se nello schema ci sono due pedine con lo stesso
   ruolo), così la stessa protezione vale per tutti gli schemi.
   Il compito che vale per una pedina: quello scritto sulla pedina, se c'è,
   altrimenti quello della protezione dello schema per il suo posto.
   Sotto la pedina compare la sigla della regola (es. «Z←», «PULL→»), solo
   negli schemi d'attacco e non nelle miniature.
   ========================================================================== */
const REGOLE_LINEA = [
  // Corsa
  { id: "zona-sx", sigla: "Z←", nome: "Zone a sinistra", tipo: "corsa" },
  { id: "zona-dx", sigla: "Z→", nome: "Zone a destra", tipo: "corsa" },
  { id: "base", sigla: "BASE", nome: "Base (l'uomo davanti)", tipo: "corsa" },
  { id: "down", sigla: "DOWN", nome: "Down (blocco verso l'interno)", tipo: "corsa" },
  { id: "doppio", sigla: "DBL", nome: "Doppio", tipo: "corsa" },
  { id: "combo", sigla: "CMB", nome: "Combo al linebacker", tipo: "corsa" },
  { id: "secondo", sigla: "LB", nome: "Secondo livello (linebacker)", tipo: "corsa" },
  { id: "reach", sigla: "RCH", nome: "Reach", tipo: "corsa" },
  { id: "pull-sx", sigla: "PULL←", nome: "Pull a sinistra", tipo: "corsa" },
  { id: "pull-dx", sigla: "PULL→", nome: "Pull a destra", tipo: "corsa" },
  { id: "trap", sigla: "TRAP", nome: "Trap", tipo: "corsa" },
  { id: "kick", sigla: "KICK", nome: "Kick out", tipo: "corsa" },
  { id: "cutoff", sigla: "CUT", nome: "Cut off (lato debole)", tipo: "corsa" },
  // Passaggio
  { id: "pass", sigla: "PP", nome: "Pass pro (l'uomo davanti)", tipo: "passaggio" },
  { id: "slide-sx", sigla: "S←", nome: "Slide a sinistra", tipo: "passaggio" },
  { id: "slide-dx", sigla: "S→", nome: "Slide a destra", tipo: "passaggio" },
  { id: "man", sigla: "MAN", nome: "Man (uomo assegnato)", tipo: "passaggio" },
  { id: "check", sigla: "CHK", nome: "Check & release", tipo: "passaggio" },
  { id: "screen", sigla: "SCR", nome: "Screen (lascia e va)", tipo: "passaggio" },
  { id: "altro", sigla: "•", nome: "Altro (vedi nota)", tipo: "altro" },
];

const Linea = (() => {
  const CHIAVE_VISTA = "playbook.compiti-sul-campo";
  const daPedina = new WeakMap(); // pedina → { regola, nota, daProtezione } (riempita da prepara)
  let sulCampo = true;
  try { sulCampo = localStorage.getItem(CHIAVE_VISTA) !== "no"; } catch (e) { /* niente */ }

  const regola = (id) => REGOLE_LINEA.find((r) => r.id === id) || null;
  const pbDi = (schema) => (schema && schema.playbook && typeof Playbook !== "undefined" && Playbook.trova ? Playbook.trova(schema.playbook) : null);
  const protezioneDi = (schema, pb = pbDi(schema)) =>
    (schema && schema.protezione && pb && (pb.protezioni || []).find((p) => p.id === schema.protezione)) || null;

  // Chi blocca di solito: la linea (gli altri si aggiungono a mano)
  const eLinea = (g) => typeof ruoloDi === "function" && ruoloDi("attacco", g.etichetta) === "linea";

  // Il compito di ogni pedina dello schema: Map(pedina → { regola, nota, daProtezione, posto })
  function compiti(schema, pb = pbDi(schema)) {
    const fuori = new Map();
    if (!schema || schema.lato !== "attacco") return fuori;
    const prot = protezioneDi(schema, pb);
    const posti = typeof Depth !== "undefined" ? Depth.posti(schema) : new Map();
    for (const g of schema.giocatori || []) {
      const posto = posti.get(g);
      if (g.compito && (g.compito.regola || g.compito.nota)) fuori.set(g, { ...g.compito, daProtezione: false, posto });
      else if (prot && prot.compiti && prot.compiti[posto]) fuori.set(g, { ...prot.compiti[posto], daProtezione: true, posto });
    }
    return fuori;
  }

  // Prima di disegnare uno schema (come Depth.prepara)
  function prepara(schema) {
    if (!schema || !schema.giocatori) return;
    const m = sulCampo ? compiti(schema) : new Map();
    for (const g of schema.giocatori) {
      const c = m.get(g);
      if (c) daPedina.set(g, { ...c, specchio: Boolean(schema.ribaltato) }); else daPedina.delete(g);
    }
  }

  // La sigla sotto la pedina («Z←»), o "" se niente
  function sigla(g) {
    const c = daPedina.get(g);
    if (!c) return "";
    const r = regola(c.regola);
    if (!r) return c.nota ? "•" : "";
    // Schema ribaltato: «a sinistra» diventa «a destra» (come le frecce)
    return c.specchio ? r.sigla.replace(/[←→]/g, (f) => (f === "←" ? "→" : "←")) : r.sigla;
  }

  function impostaSulCampo(v) {
    sulCampo = Boolean(v);
    try { localStorage.setItem(CHIAVE_VISTA, sulCampo ? "si" : "no"); } catch (e) { /* niente */ }
  }

  // Testo completo di un compito: «Zone a sinistra · aiuta sul 3-tech»
  function testo(c) {
    if (!c) return "";
    const r = regola(c.regola);
    return [r ? r.nome : "", c.nota || ""].filter(Boolean).join(" · ");
  }

  const nuovoId = () => "pr_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  return {
    REGOLE: REGOLE_LINEA, regola, protezioneDi, compiti, prepara, sigla, testo, eLinea, nuovoId,
    get sulCampo() { return sulCampo; }, impostaSulCampo,
  };
})();
