/* ==========================================================================
   SCOUTING DELL'AVVERSARIO (computer)
   --------------------------------------------------------------------------
   Menu ⋯ del playbook → «🔎 Scouting avversari…».
   - Per ogni avversario uno o più VIDEO osservati (es. «vs Lions del 5/10»).
     Un video è un record dell'archivio partite con scout: true
     (partite.js): lo compilano anche i co-allenatori con «modifica», si
     salva online e funziona senza rete.
   - Il file video può stare SUL COMPUTER (VideoLocali: nel browser, fino a
     10 GB in tutto, solo su questo computer) e/o essere un LINK HUDL che si
     apre in una finestra accanto.
   - Per ogni azione si segnano a chip: down e distanza, zona del campo,
     fronte, copertura, pressione (blitz), che attacco avevano davanti,
     una nota. Col video sul computer si salva anche il momento: un clic
     sull'azione la rivede.
   - Il report mette insieme tutti i video dell'avversario: per situazione
     (le stesse del call sheet) la copertura più usata, il blitz, il fronte,
     più le frasi da leggere al volo («3° & lungo: Cover 1 nel 55%»). Un clic
     su una situazione rivede in fila tutte le sue azioni.
   Il piano partita (piani.js) usa queste tendenze per «✨ Suggerisci»,
   insieme a «Funziona contro» degli schemi (schema.contro).
   ========================================================================== */

/* ---------- Le difese: coperture, pressione, fronti ---------- */
const DIFESE = {
  coperture: [
    { id: "c0", sigla: "C0", nome: "Cover 0" },
    { id: "c1", sigla: "C1", nome: "Cover 1" },
    { id: "c2", sigla: "C2", nome: "Cover 2" },
    { id: "c2m", sigla: "2M", nome: "2-Man" },
    { id: "c3", sigla: "C3", nome: "Cover 3" },
    { id: "c4", sigla: "C4", nome: "Cover 4" },
    { id: "c6", sigla: "C6", nome: "Cover 6" },
  ],
  pressioni: [
    { id: "no", nome: "Nessun blitz" },
    { id: "lb", nome: "Blitz di LB", blitz: true },
    { id: "db", nome: "Blitz di DB", blitz: true },
    { id: "zero", nome: "Tutti dentro", blitz: true },
  ],
  fronti: ["4-3", "3-4", "4-2-5", "3-3-5", "4-4", "5-2", "4-2", "3-3"],
  attacchi: [
    { id: "2x2", nome: "2×2" },
    { id: "3x1", nome: "Trips 3×1" },
    { id: "2back", nome: "2 back (I, pro)" },
    { id: "empty", nome: "Empty" },
    { id: "heavy", nome: "Pesante (2 TE)" },
  ],
  zone: [
    { id: "campo", nome: "Campo aperto" },
    { id: "red", nome: "Red zone" },
    { id: "gl", nome: "Goal line" },
  ],
};

/* ==========================================================================
   VIDEO SUL COMPUTER (IndexedDB del browser)
   I file restano su questo computer, anche dopo l'analisi, finché non li
   togli tu. Limite: 10 GB in tutto (e lo spazio libero del disco).
   ========================================================================== */
const VideoLocali = (() => {
  const LIMITE = 10 * 1024 ** 3;
  const CHIAVE_INDICE = "playbook.video-locali";
  let db = null;

  function apri() {
    if (db) return Promise.resolve(db);
    return new Promise((ok, ko) => {
      const r = indexedDB.open("playbook-video", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("file");
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = () => ko(r.error);
    });
  }
  const indice = () => { try { return JSON.parse(localStorage.getItem(CHIAVE_INDICE)) || {}; } catch (e) { return {}; } };
  const scriviIndice = (x) => { try { localStorage.setItem(CHIAVE_INDICE, JSON.stringify(x)); } catch (e) { /* niente */ } };
  const usato = () => Object.values(indice()).reduce((s, v) => s + (v.dimensione || 0), 0);

  async function salva(id, file, info = {}) {
    const prima = indice();
    const giaQui = prima[id] ? prima[id].dimensione : 0;
    if (usato() - giaQui + file.size > LIMITE) {
      throw new Error(`Non c'è posto: i video sul computer arriverebbero a ${gb(usato() - giaQui + file.size)} (limite ${gb(LIMITE)}). Togli qualche video vecchio dall'elenco dello scouting.`);
    }
    if (navigator.storage && navigator.storage.estimate) {
      const s = await navigator.storage.estimate();
      if (s.quota && s.quota - s.usage < file.size * 1.05) throw new Error(`Sul disco di questo computer non c'è abbastanza spazio libero per ${gb(file.size)}.`);
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // che il browser non lo cancelli da solo
    const d = await apri();
    await new Promise((ok, ko) => {
      const t = d.transaction("file", "readwrite");
      t.objectStore("file").put(file, id);
      t.oncomplete = ok;
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error || new Error("Copia del video interrotta"));
    });
    const ind = indice();
    ind[id] = { nome: file.name, dimensione: file.size, creato: Date.now(), ...info };
    scriviIndice(ind);
  }

  async function carica(id) {
    if (!indice()[id]) return null;
    const d = await apri();
    return new Promise((ok) => {
      const r = d.transaction("file").objectStore("file").get(id);
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ok(null);
    });
  }

  async function elimina(id) {
    const ind = indice();
    delete ind[id];
    scriviIndice(ind);
    const d = await apri();
    await new Promise((ok) => {
      const t = d.transaction("file", "readwrite");
      t.objectStore("file").delete(id);
      t.oncomplete = ok;
      t.onerror = ok;
    });
  }

  const gb = (b) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toLocaleString("it-IT", { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(b / 1024 ** 2))} MB`);
  const presente = (id) => Boolean(indice()[id]);
  return { LIMITE, salva, carica, elimina, usato, presente, indice, gb };
})();

/* ==========================================================================
   TENDENZE (calcoli, senza schermate)
   ========================================================================== */
const Scout = (() => {
  const normale = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9à-ù]+/g, " ").trim();
  const ORDINE_FASCE = ["1-10", "2-corto", "2-lungo", "3-corto", "3-medio", "3-lungo", "red-zone", "goal-line"];
  const nomeFascia = (id) => ((typeof SITUAZIONI !== "undefined" && SITUAZIONI.find((s) => s.id === id)) || {}).nome || id;

  // I video di un avversario (o di tutti) nel playbook
  const video = (idPb, avversario = null) => Partite.scoutDelPlaybook(idPb)
    .filter((r) => avversario == null || normale(r.avversario) === normale(avversario));

  // Gli avversari con almeno un video: [{ nome, video, azioni }]
  function avversari(idPb) {
    const m = new Map();
    for (const r of video(idPb)) {
      const k = normale(r.avversario);
      if (!m.has(k)) m.set(k, { nome: r.avversario, video: [], azioni: 0 });
      const x = m.get(k);
      x.video.push(r);
      x.azioni += (r.azioni || []).length;
    }
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  }

  // Le situazioni di un'azione (come Partite.fasce, ma la distanza può mancare)
  function fasce(a) {
    const out = [];
    if (a.down === 1) out.push("1-10");
    else if (a.down >= 2 && a.distanza) {
      if (a.down === 2) out.push(a.distanza <= 3 ? "2-corto" : "2-lungo");
      else out.push(a.distanza <= 2 ? "3-corto" : a.distanza <= 6 ? "3-medio" : "3-lungo");
    }
    if (a.zona === "red") out.push("red-zone");
    if (a.zona === "gl") out.push("goal-line");
    return out;
  }

  const eBlitz = (p) => Boolean((DIFESE.pressioni.find((x) => x.id === p) || {}).blitz);
  const nomeCopertura = (id) => (DIFESE.coperture.find((c) => c.id === id) || {}).nome || id;
  const nomeFronte = (id) => String(id || "").replace(/^x:/, "");

  // Distribuzione di un gruppo di azioni
  function distribuzione(azioni) {
    const d = { n: azioni.length, cop: new Map(), copN: 0, blitz: 0, pressN: 0, fronti: new Map(), frontiN: 0, gusci: new Map(), gusciN: 0, boxTot: 0, boxN: 0, azioni };
    for (const a of azioni) {
      if (a.guscio != null && a.guscio !== "") { d.gusci.set(a.guscio, (d.gusci.get(a.guscio) || 0) + 1); d.gusciN++; }
      if (a.box != null) { d.boxTot += a.box; d.boxN++; }
      if (a.copertura && a.copertura !== "?") { d.cop.set(a.copertura, (d.cop.get(a.copertura) || 0) + 1); d.copN++; }
      if (a.pressione) { d.pressN++; if (eBlitz(a.pressione)) d.blitz++; }
      if (a.fronte) { d.fronti.set(a.fronte, (d.fronti.get(a.fronte) || 0) + 1); d.frontiN++; }
    }
    return d;
  }
  const prima = (mappa) => [...mappa.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const pct = (k, n) => Math.round((k / n) * 100);

  /* Le tendenze di un avversario: totale, per situazione, per attacco che
     avevano davanti, e le frasi da leggere al volo. */
  function tendenze(idPb, avversario) {
    const vid = video(idPb, avversario);
    const azioni = vid.flatMap((r) => (r.azioni || []).map((a) => ({ ...a, video: r.id })));
    const totale = distribuzione(azioni);
    const perFascia = new Map();
    for (const f of ORDINE_FASCE) {
      const qui = azioni.filter((a) => fasce(a).includes(f));
      if (qui.length) perFascia.set(f, distribuzione(qui));
    }
    const perAttacco = new Map();
    for (const at of DIFESE.attacchi) {
      const qui = azioni.filter((a) => a.contro === at.id);
      if (qui.length) perAttacco.set(at.id, distribuzione(qui));
    }
    return { n: azioni.length, video: vid, azioni, totale, perFascia, perAttacco, frasi: frasi(totale, perFascia, perAttacco) };
  }

  // Una frase per situazione, solo se ci sono abbastanza azioni (almeno 3)
  const NOMI_GUSCIO = { 0: "nessuna safety alta", 1: "1 safety alta", 2: "2 safety alte" };
  function descrivi(d, { minimo = 3 } = {}) {
    const parti = [];
    const c = prima(d.cop);
    if (c && d.copN >= minimo && c[1] / d.copN >= 0.4) parti.push(`${nomeCopertura(c[0])} nel ${pct(c[1], d.copN)}% (${c[1]}/${d.copN})`);
    const g = prima(d.gusci);
    if (g && d.gusciN >= minimo && g[1] / d.gusciN >= 0.5) parti.push(`${NOMI_GUSCIO[g[0]]} nel ${pct(g[1], d.gusciN)}% (${g[1]}/${d.gusciN})`);
    if (d.pressN >= minimo && d.blitz / d.pressN >= 0.35) parti.push(`blitz nel ${pct(d.blitz, d.pressN)}% (${d.blitz}/${d.pressN})`);
    else if (d.pressN >= minimo + 2 && d.blitz === 0) parti.push("mai blitz");
    return parti.join(", ");
  }
  function frasi(totale, perFascia, perAttacco) {
    const out = [];
    if (totale.n) {
      const f = prima(totale.fronti), c = prima(totale.cop);
      const base = [
        f && totale.frontiN >= 3 ? `fronte ${nomeFronte(f[0])} (${pct(f[1], totale.frontiN)}%)` : "",
        c && totale.copN >= 3 ? `${nomeCopertura(c[0])} (${pct(c[1], totale.copN)}%)` : "",
        totale.pressN >= 3 ? `blitz nel ${pct(totale.blitz, totale.pressN)}%` : "",
        totale.gusciN >= 3 && prima(totale.gusci) ? `${NOMI_GUSCIO[prima(totale.gusci)[0]]} (${pct(prima(totale.gusci)[1], totale.gusciN)}%)` : "",
        totale.boxN >= 3 ? `box medio ${Math.round((totale.boxTot / totale.boxN) * 10) / 10}` : "",
      ].filter(Boolean).join(", ");
      if (base) out.push({ testo: `Di base: ${base}`, fascia: null });
    }
    for (const [f, d] of perFascia) {
      const t = descrivi(d);
      if (t) out.push({ testo: `${nomeFascia(f)}: ${t}`, fascia: f });
    }
    for (const [id, d] of perAttacco) {
      const t = descrivi(d);
      if (t) out.push({ testo: `Contro ${(DIFESE.attacchi.find((x) => x.id === id) || {}).nome}: ${t}`, contro: id });
    }
    return out;
  }

  /* Quanto pesa ogni difesa in una distribuzione (per i suggerimenti):
     { c1: 0.55, blitz: 0.64, "f:4-3": 0.7 } */
  function quote(d) {
    const q = {};
    if (!d) return q;
    for (const [id, k] of d.cop) q[id] = k / (d.copN || 1);
    /* Senza la copertura segnata, le safety alte la fanno intuire:
       1 alta → metà Cover 1 e metà Cover 3; 2 alte → Cover 2 e Cover 4;
       nessuna → Cover 0. Contano solo se mancano le coperture vere. */
    if (!d.copN && d.gusciN) {
      const stima = { 0: { c0: 1 }, 1: { c1: 0.5, c3: 0.5 }, 2: { c2: 0.5, c4: 0.5 } };
      for (const [g, k] of d.gusci) for (const [id, p] of Object.entries(stima[g] || {})) q[id] = (q[id] || 0) + (k * p) / d.gusciN;
    }
    if (d.pressN) q.blitz = d.blitz / d.pressN;
    for (const [id, k] of d.fronti) q["f:" + id] = k / (d.frontiN || 1);
    return q;
  }
  /* Quanto uno schema «batte» quello che fanno: la parte di coperture che
     batte, più metà del blitz se batte il blitz, più un po' dei fronti. */
  function bonus(schema, q) {
    const contro = schema.contro || [];
    let b = 0;
    for (const id of contro) {
      if (id === "blitz") b += 0.6 * (q.blitz || 0);
      else if (id.startsWith("f:")) b += 0.4 * (q[id] || 0);
      else b += q[id] || 0;
    }
    return Math.min(1, b);
  }

  // I fronti: quelli di base più quelli scritti a mano negli scouting
  function fronti(idPb) {
    const extra = new Set();
    for (const r of idPb ? video(idPb) : []) for (const a of r.azioni || []) if (a.fronte && a.fronte.startsWith("x:")) extra.add(a.fronte);
    return [...DIFESE.fronti, ...[...extra].sort()];
  }

  // Sigla e nome di una voce di schema.contro
  function voce(id) {
    if (id === "blitz") return { sigla: "BLZ", nome: "Blitz" };
    if (id.startsWith("f:")) return { sigla: nomeFronte(id.slice(2)), nome: `Fronte ${nomeFronte(id.slice(2))}` };
    const c = DIFESE.coperture.find((x) => x.id === id);
    return c ? { sigla: c.sigla, nome: c.nome } : { sigla: id, nome: id };
  }

  return { NOMI_GUSCIO, normale, ORDINE_FASCE, nomeFascia, video, avversari, fasce, distribuzione, tendenze, quote, bonus, fronti, voce, nomeCopertura, nomeFronte, eBlitz, pct, prima };
})();
