/* ==========================================================================
   SCHERMATA DI BLOCCO «LAVAGNA» (computer e telefono)
   --------------------------------------------------------------------------
   Dopo l'animazione di caricamento compare una lavagna con solo il
   riquadro della squadra (logo e nome). Toccandolo:
   - se su questo dispositivo c'è un PIN → tastierino (e Face ID / Touch ID
     se attivato, che parte da solo);
   - se c'è la sessione ma nessun PIN → si entra subito;
   - se non c'è la sessione → email e password (callback alleCredenziali).
   Il PIN e lo sblocco col volto/impronta valgono SOLO su questo dispositivo:
   sono una serratura in più sopra l'account, non lo sostituiscono.
     localStorage «playbook.blocco.<id utente>» =
       { sale, impronta, cifre, passkey, tentativi, squadra: { nome, logo }, email }
     localStorage «playbook.blocco.ultimo» = id dell'ultimo utente entrato qui
   Il PIN non si salva mai: solo la sua «impronta» (PBKDF2, 120 000 giri).
   Face ID / Touch ID / Windows Hello: una passkey del dispositivo (WebAuthn)
   usata solo per confermare che sei tu; nessun dato biometrico esce dal
   telefono.
   ========================================================================== */
const Blocco = (() => {
  const PREFISSO = "playbook.blocco.";
  const MAX_TENTATIVI = 5;

  /* ---------- Dati per dispositivo ---------- */
  const leggi = (id) => { try { return JSON.parse(localStorage.getItem(PREFISSO + id)) || {}; } catch (e) { return {}; } };
  const scrivi = (id, v) => { try { localStorage.setItem(PREFISSO + id, JSON.stringify(v)); } catch (e) { /* niente */ } };
  const aggiorna = (id, campi) => scrivi(id, { ...leggi(id), ...campi });

  function ricordaSquadra(utente, squadra) {
    if (!utente || !utente.id || utente.id === "locale") return;
    aggiorna(utente.id, { squadra: { nome: (squadra && squadra.nome) || "", logo: (squadra && squadra.logo) || null }, email: utente.email || "" });
    try { localStorage.setItem(PREFISSO + "ultimo", utente.id); } catch (e) { /* niente */ }
  }
  function ultimo() {
    let id = null;
    try { id = localStorage.getItem(PREFISSO + "ultimo"); } catch (e) { /* niente */ }
    if (!id) return null;
    const d = leggi(id);
    return d.email || d.squadra ? { id, email: d.email || "", squadra: d.squadra || null } : null;
  }
  function impostazioni(id) {
    const d = leggi(id);
    return { pin: Boolean(d.impronta), cifre: d.cifre || 4, passkey: Boolean(d.passkey), tentativi: d.tentativi || 0 };
  }

  /* ---------- PIN (solo l'impronta, mai il numero) ---------- */
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const daB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function impronta(pin, sale) {
    const chiave = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
    const bit = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: sale, iterations: 120000, hash: "SHA-256" }, chiave, 256);
    return b64(bit);
  }
  async function impostaPin(id, pin) {
    if (!/^\d{4,6}$/.test(pin)) throw new Error("Il PIN è di 4, 5 o 6 cifre.");
    const sale = crypto.getRandomValues(new Uint8Array(16));
    aggiorna(id, { sale: b64(sale), impronta: await impronta(pin, sale), cifre: pin.length, tentativi: 0 });
  }
  async function verificaPin(id, pin) {
    const d = leggi(id);
    if (!d.impronta) return false;
    const ok = (await impronta(pin, daB64(d.sale))) === d.impronta;
    aggiorna(id, { tentativi: ok ? 0 : (d.tentativi || 0) + 1 });
    return ok;
  }
  function togliPin(id) {
    const d = leggi(id);
    delete d.sale; delete d.impronta; delete d.cifre; delete d.passkey; delete d.tentativi;
    scrivi(id, d);
  }
  const azzeraTentativi = (id) => aggiorna(id, { tentativi: 0 });

  /* ---------- Face ID / Touch ID / Windows Hello (passkey locale) ---------- */
  function nomeBiometria() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "Face ID";
    if (/Macintosh/.test(ua)) return "Touch ID";
    if (/Windows/.test(ua)) return "Windows Hello";
    if (/Android/.test(ua)) return "l'impronta";
    return "volto o impronta";
  }
  async function passkeyDisponibile() {
    try {
      return Boolean(window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable
        && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch (e) { return false; }
  }
  async function attivaPasskey(id, email) {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "Playbook" },
        user: { id: new TextEncoder().encode(id), name: email || "coach", displayName: email || "Coach" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
        timeout: 60000,
      },
    });
    if (!cred) throw new Error("Attivazione annullata");
    aggiorna(id, { passkey: b64(cred.rawId) });
  }
  // Va chiamata DENTRO il tocco (Safari vuole il gesto dell'utente)
  function sbloccaPasskey(id) {
    const d = leggi(id);
    if (!d.passkey) return Promise.reject(new Error("nessuna passkey"));
    return navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: "public-key", id: daB64(d.passkey), transports: ["internal"] }],
        userVerification: "required",
        timeout: 60000,
      },
    }).then((r) => { if (!r) throw new Error("annullato"); azzeraTentativi(id); return true; });
  }
  const togliPasskey = (id) => { const d = leggi(id); delete d.passkey; scrivi(id, d); };

  /* ---------- La schermata ---------- */
  let opz = null, inserito = "", stato = "", velo = null;
  const ridotto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  const LAVAGNA = `
    <svg class="blc-gesso" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <line x1="60" y1="420" x2="940" y2="420" class="blc-t" style="--l:900;--r:0s"/>
      <circle cx="400" cy="450" r="14" class="blc-t" style="--l:90;--r:.2s"/><circle cx="460" cy="450" r="14" class="blc-t" style="--l:90;--r:.3s"/>
      <circle cx="520" cy="450" r="14" class="blc-t" style="--l:90;--r:.4s"/><circle cx="580" cy="450" r="14" class="blc-t" style="--l:90;--r:.5s"/>
      <circle cx="640" cy="450" r="14" class="blc-t" style="--l:90;--r:.6s"/><circle cx="200" cy="450" r="14" class="blc-t" style="--l:90;--r:.7s"/>
      <circle cx="820" cy="450" r="14" class="blc-t" style="--l:90;--r:.8s"/>
      <path d="M200 435V300L300 250" class="blc-t" style="--l:260;--r:1s"/>
      <path d="M820 435V320C820 270 760 250 700 250" class="blc-t" style="--l:260;--r:1.2s"/>
      <path d="M300 250l-14-2m14 2l-6 12" class="blc-t" style="--l:40;--r:1.7s"/>
      <path d="M700 250l12-6m-12 6l12 6" class="blc-t" style="--l:40;--r:1.8s"/>
      <path d="M300 372l16 16m0-16l-16 16M690 372l16 16m0-16l-16 16M620 330l16 16m0-16l-16 16" class="blc-t" style="--l:140;--r:1.4s"/>
    </svg>
    <svg class="blc-freccia" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"><path d="M40 520C260 470 360 120 620 140C760 150 860 230 960 120M960 120l-60 4m60-4l-22 54"/></svg>
    <div class="blc-cancellino" aria-hidden="true"></div>`;

  function stemma(squadra) {
    const box = el("span", "blc-riquadro");
    const anello = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    anello.setAttribute("class", "blc-anello");
    anello.setAttribute("viewBox", "0 0 100 100");
    anello.setAttribute("preserveAspectRatio", "none");
    anello.innerHTML = '<rect x="1" y="1" width="98" height="98" rx="24" pathLength="1000"/>';
    box.appendChild(anello);
    if (squadra && squadra.logo) {
      const img = el("img", "blc-logo");
      img.src = squadra.logo;
      img.alt = "";
      img.addEventListener("error", () => { img.replaceWith(iniziali(squadra.nome)); });
      box.appendChild(img);
    } else if (squadra && squadra.nome) {
      box.appendChild(iniziali(squadra.nome));
    } else {
      // Nessuna squadra conosciuta su questo dispositivo: il marchio dell'app
      box.insertAdjacentHTML("beforeend", '<svg class="blc-logo" viewBox="0 0 120 120" aria-hidden="true"><path d="M4 40h112M4 70h112M4 100h112" stroke="rgba(244,241,228,.35)" stroke-width="2" fill="none"/><path d="M36 94V52h40" stroke="#F4F1E4" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 42l12 10-12 10z" fill="#F4F1E4"/><circle cx="36" cy="94" r="10" fill="none" stroke="#F4F1E4" stroke-width="4"/><path d="M78 84l14 14M92 84l-14 14" stroke="#F4F1E4" stroke-width="5" stroke-linecap="round"/></svg>');
    }
    return box;
  }
  function iniziali(nome) {
    const s = el("span", "blc-iniziali", String(nome || "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "PB");
    return s;
  }

  /* mostra({ utente, squadra, email, alEntrare, alleCredenziali, soloSblocco })
     utente = sessione valida (o null); soloSblocco = «Blocca adesso» da dentro l'app */
  function mostra(o) {
    opz = o;
    inserito = "";
    if (velo) velo.remove();
    velo = el("div", "blc");
    velo.setAttribute("role", "dialog");
    velo.setAttribute("aria-modal", "true");
    velo.setAttribute("aria-label", "Accesso");
    velo.innerHTML = LAVAGNA;

    const centro = el("div", "blc-centro");
    const btn = el("button", "blc-stemma");
    btn.type = "button";
    btn.setAttribute("aria-label", "Entra");
    btn.appendChild(stemma(o.squadra));
    btn.appendChild(el("span", "blc-nome", (o.squadra && o.squadra.nome) || "Playbook"));
    btn.appendChild(el("span", "blc-sotto", o.squadra && o.squadra.nome ? "Playbook" : "Disegna. Organizza. Vinci."));
    btn.appendChild(el("span", "blc-invito", "Tocca per entrare"));
    btn.addEventListener("click", tocco);
    centro.appendChild(btn);
    velo.appendChild(centro);

    // Il PIN
    const pan = el("div", "blc-pannello");
    pan.appendChild(el("h2", "", "Inserisci il PIN"));
    const punti = el("div", "blc-puntini");
    pan.appendChild(punti);
    pan.appendChild(el("p", "blc-messaggio"));
    const tast = el("div", "blc-tastierino");
    for (const t of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "⌫"]) {
      const b = el("button", "blc-tasto" + (t === "bio" ? " blc-bio" : t === "⌫" ? " blc-canc" : ""), t === "bio" ? "" : t);
      b.type = "button";
      b.dataset.t = t;
      b.setAttribute("aria-label", t === "⌫" ? "Cancella" : t === "bio" ? "Usa " + nomeBiometria() : t);
      if (t === "bio") b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.5 1 4.5 1 6 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      b.addEventListener("click", () => (t === "bio" ? biometria() : premi(t)));
      tast.appendChild(b);
    }
    pan.appendChild(tast);
    const altre = el("div", "blc-altre");
    const cred = el("button", "blc-link", "Entra con email e password");
    cred.type = "button";
    cred.addEventListener("click", () => credenziali());
    altre.appendChild(cred);
    pan.appendChild(altre);
    velo.appendChild(pan);

    document.body.appendChild(velo);
    document.body.classList.add("blc-aperto");
    document.addEventListener("keydown", tasti, true);
    imposta("blocco");
    requestAnimationFrame(() => velo.classList.add("visibile"));
    if (o.soloSblocco) setTimeout(() => tocco(), 50);
  }

  function imposta(s) {
    stato = s;
    if (velo) velo.dataset.stato = s;
  }

  function aggiornaPuntini() {
    if (!velo || !opz.utente) return;
    const cifre = impostazioni(opz.utente.id).cifre;
    const punti = velo.querySelector(".blc-puntini");
    if (punti.children.length !== cifre) { punti.innerHTML = ""; for (let i = 0; i < cifre; i++) punti.appendChild(el("i")); }
    [...punti.children].forEach((p, i) => p.classList.toggle("pieno", i < inserito.length));
  }

  function tocco() {
    if (stato === "pin") { imposta("blocco"); return; }
    if (stato !== "blocco") return;
    const u = opz.utente;
    if (!u) { esci(() => opz.alleCredenziali && opz.alleCredenziali()); return; }
    const imp = impostazioni(u.id);
    if (!imp.pin) { successo(); return; } // nessun PIN qui: si entra
    inserito = "";
    aggiornaPuntini();
    const bio = velo.querySelector(".blc-bio");
    bio.classList.toggle("nascosto", !imp.passkey);
    messaggio(imp.tentativi >= MAX_TENTATIVI ? "Troppi tentativi: entra con email e password" : "");
    velo.classList.toggle("bloccato", imp.tentativi >= MAX_TENTATIVI);
    imposta("pin");
    // Face ID / Touch ID parte da solo (dentro il tocco, come vuole Safari)
    if (imp.passkey && imp.tentativi < MAX_TENTATIVI) biometria();
  }

  function messaggio(t) { const m = velo && velo.querySelector(".blc-messaggio"); if (m) m.textContent = t; }

  function biometria() {
    if (!opz.utente) return;
    velo.classList.add("bio-in-corso");
    sbloccaPasskey(opz.utente.id)
      .then(() => { velo.classList.remove("bio-in-corso"); successo(); })
      .catch(() => { if (velo) { velo.classList.remove("bio-in-corso"); messaggio("Usa il PIN"); } });
  }

  async function premi(t) {
    if (stato !== "pin" || velo.classList.contains("bloccato") || velo.classList.contains("verifica")) return;
    const tasto = velo.querySelector(`.blc-tasto[data-t="${t}"]`);
    if (tasto) { tasto.classList.add("premuto"); setTimeout(() => tasto.classList.remove("premuto"), 120); }
    if (t === "⌫") { inserito = inserito.slice(0, -1); aggiornaPuntini(); return; }
    const cifre = impostazioni(opz.utente.id).cifre;
    if (inserito.length >= cifre) return;
    inserito += t;
    aggiornaPuntini();
    if (inserito.length < cifre) return;
    velo.classList.add("verifica");
    const ok = await verificaPin(opz.utente.id, inserito).catch(() => false);
    if (!velo) return;
    velo.classList.remove("verifica");
    if (ok) { successo(); return; }
    const punti = velo.querySelector(".blc-puntini");
    punti.classList.add("sbagliato");
    const rimasti = MAX_TENTATIVI - impostazioni(opz.utente.id).tentativi;
    messaggio(rimasti > 0 ? `PIN sbagliato${rimasti <= 2 ? ` · ancora ${rimasti} ${rimasti === 1 ? "tentativo" : "tentativi"}` : ""}` : "Troppi tentativi: entra con email e password");
    if (rimasti <= 0) velo.classList.add("bloccato");
    setTimeout(() => { if (!velo) return; punti.classList.remove("sbagliato"); inserito = ""; aggiornaPuntini(); }, 600);
  }

  // Entrata: la freccia di gesso attraversa la lavagna e la cancella
  function successo() {
    imposta("entra");
    // L'app si prepara sotto mentre il gesso cancella la lavagna
    try { if (opz.alEntrare) Promise.resolve(opz.alEntrare()).catch(() => {}); } catch (e) { /* niente */ }
    setTimeout(chiudi, ridotto() ? 60 : 1500);
  }
  function credenziali() {
    esci(() => opz.alleCredenziali && opz.alleCredenziali());
  }
  function esci(dopo) {
    imposta("esce");
    setTimeout(() => { chiudi(); dopo(); }, ridotto() ? 30 : 380);
  }
  function chiudi() {
    document.removeEventListener("keydown", tasti, true);
    document.body.classList.remove("blc-aperto");
    if (velo) velo.remove();
    velo = null;
    stato = "";
  }

  function tasti(e) {
    if (!velo) return;
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    e.stopPropagation(); // niente scorciatoie dell'app sotto
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); premi(e.key); }
    else if (e.key === "Backspace") { e.preventDefault(); premi("⌫"); }
    else if (e.key === "Enter" && stato === "blocco") { e.preventDefault(); tocco(); }
    else if (e.key === "Escape" && stato === "pin" && !opz.soloSblocco) { e.preventDefault(); imposta("blocco"); }
  }

  /* ---------- «Blocca adesso» da dentro l'app ---------- */
  function blocca(utente, squadra) {
    if (!utente || !impostazioni(utente.id).pin) return false;
    mostra({ utente, squadra, soloSblocco: true, alEntrare: () => {}, alleCredenziali: () => location.reload() });
    return true;
  }

  /* ---------- Impostazioni: PIN e Face ID su questo dispositivo ---------- */
  async function apriImpostazioni(utente, { squadra = null } = {}) {
    if (!utente || utente.id === "locale") return;
    let finestra = document.getElementById("blc-impostazioni");
    if (finestra) finestra.remove();
    finestra = el("div", "blc-imp-velo");
    finestra.id = "blc-impostazioni";
    const foglio = el("div", "blc-imp");
    finestra.appendChild(foglio);
    finestra.addEventListener("click", (e) => { if (e.target === finestra) chiudiImp(); });
    const chiudiImp = () => { finestra.classList.remove("visibile"); setTimeout(() => finestra.remove(), 200); document.removeEventListener("keydown", escImp, true); };
    const escImp = (e) => { if (e.key === "Escape") { e.stopPropagation(); chiudiImp(); } };
    document.addEventListener("keydown", escImp, true);
    document.body.appendChild(finestra);
    requestAnimationFrame(() => finestra.classList.add("visibile"));
    const bioOk = await passkeyDisponibile();

    const disegna = (avviso = "") => {
      const imp = impostazioni(utente.id);
      foglio.innerHTML = "";
      const testa = el("div", "blc-imp-testa");
      testa.appendChild(el("h2", "", "🔒 Accesso su questo dispositivo"));
      const x = el("button", "blc-imp-x", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Chiudi");
      x.addEventListener("click", chiudiImp);
      testa.appendChild(x);
      foglio.appendChild(testa);
      foglio.appendChild(el("p", "blc-imp-testo", "Dopo l'animazione d'apertura compare la lavagna con il logo della squadra: toccandola, con un PIN si entra solo inserendolo. Vale solo su questo dispositivo; se lo dimentichi, «Entra con email e password»."));

      // PIN
      const riga = el("div", "blc-imp-riga");
      const t = el("div", "blc-imp-voce");
      t.appendChild(el("strong", "", "PIN"));
      t.appendChild(el("span", "", imp.pin ? `Attivo · ${imp.cifre} cifre` : "Nessun PIN: si entra toccando la lavagna"));
      riga.appendChild(t);
      const azioni = el("div", "blc-imp-azioni");
      const bottone = (testo, classe, fn) => { const b = el("button", classe, testo); b.type = "button"; b.addEventListener("click", fn); azioni.appendChild(b); return b; };
      bottone(imp.pin ? "Cambia" : "Imposta il PIN", "blc-imp-btn primario", () => moduloPin());
      if (imp.pin) bottone("Togli", "blc-imp-btn", () => { togliPin(utente.id); disegna("PIN tolto: si entra toccando la lavagna"); });
      riga.appendChild(azioni);
      foglio.appendChild(riga);

      // Face ID / Touch ID
      const riga2 = el("div", "blc-imp-riga");
      const t2 = el("div", "blc-imp-voce");
      const nome = nomeBiometria();
      t2.appendChild(el("strong", "", nome.charAt(0).toUpperCase() + nome.slice(1)));
      t2.appendChild(el("span", "", !bioOk ? "Non disponibile su questo dispositivo o browser"
        : imp.passkey ? "Attivo: parte da solo quando tocchi la lavagna"
          : imp.pin ? `Sblocca con ${nome} invece del PIN` : "Prima imposta un PIN (serve se il volto o l'impronta non funzionano)"));
      riga2.appendChild(t2);
      const az2 = el("div", "blc-imp-azioni");
      if (bioOk && imp.pin && !imp.passkey) {
        const b = el("button", "blc-imp-btn primario", "Attiva");
        b.type = "button";
        b.addEventListener("click", () => {
          attivaPasskey(utente.id, utente.email)
            .then(() => disegna(`${nome} attivo`))
            .catch(() => disegna(`${nome} non attivato: riprova`));
        });
        az2.appendChild(b);
      }
      if (imp.passkey) {
        const b = el("button", "blc-imp-btn", "Togli");
        b.type = "button";
        b.addEventListener("click", () => { togliPasskey(utente.id); disegna(`${nome} tolto`); });
        az2.appendChild(b);
      }
      riga2.appendChild(az2);
      foglio.appendChild(riga2);

      if (imp.pin) {
        const ora = el("button", "blc-imp-btn largo", "🔒 Blocca adesso");
        ora.type = "button";
        ora.addEventListener("click", () => { chiudiImp(); blocca(utente, squadra || leggi(utente.id).squadra); });
        foglio.appendChild(ora);
      }
      if (avviso) foglio.appendChild(el("p", "blc-imp-ok", avviso));
    };

    // Scegli e ripeti il PIN
    const moduloPin = () => {
      foglio.innerHTML = "";
      const testa = el("div", "blc-imp-testa");
      testa.appendChild(el("h2", "", "Scegli il PIN"));
      foglio.appendChild(testa);
      const form = el("form", "blc-imp-form");
      const a = el("input");
      const b = el("input");
      for (const [i, ph] of [[a, "PIN (4–6 cifre)"], [b, "Ripeti il PIN"]]) {
        i.type = "password";
        i.inputMode = "numeric";
        i.autocomplete = "new-password";
        i.maxLength = 6;
        i.placeholder = ph;
        i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, ""); });
      }
      const err = el("p", "blc-imp-err");
      const ok = el("button", "blc-imp-btn primario largo", "Salva il PIN");
      ok.type = "submit";
      const annulla = el("button", "blc-imp-btn largo", "Annulla");
      annulla.type = "button";
      annulla.addEventListener("click", () => disegna());
      form.append(a, b, err, ok, annulla);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!/^\d{4,6}$/.test(a.value)) { err.textContent = "Il PIN è di 4, 5 o 6 cifre."; a.focus(); return; }
        if (a.value !== b.value) { err.textContent = "I due PIN non sono uguali."; b.value = ""; b.focus(); return; }
        await impostaPin(utente.id, a.value);
        disegna("PIN salvato: lo chiederà la prossima volta che apri l'app");
      });
      foglio.appendChild(form);
      a.focus();
    };
    disegna();
  }

  /* ---------- Il primo invito, dentro l'app ---------- */
  /* dentro = un elemento della pagina (telefono): la proposta va subito
     prima di lui, invece di galleggiare sopra i pulsanti */
  function proponi(utente, apri, { dentro = null } = {}) {
    if (!utente || utente.id === "locale" || impostazioni(utente.id).pin || leggi(utente.id).rimandato) return;
    if (document.querySelector(".blc-proposta")) return;
    const c = el("div", "blc-proposta" + (dentro ? " dentro" : ""));
    c.appendChild(el("span", "", "🔒 Vuoi proteggere l'accesso a questo dispositivo con un PIN (e Face ID sul telefono)?"));
    const si = el("button", "blc-imp-btn primario", "Imposta");
    si.type = "button";
    si.addEventListener("click", () => { c.remove(); apri(); });
    const no = el("button", "blc-imp-btn", "Più tardi");
    no.type = "button";
    no.addEventListener("click", () => { aggiorna(utente.id, { rimandato: true }); c.remove(); });
    c.append(si, no);
    if (dentro) dentro.before(c); else document.body.appendChild(c);
    requestAnimationFrame(() => c.classList.add("visibile"));
  }

  return {
    mostra, blocca, ricordaSquadra, ultimo, impostazioni, impostaPin, verificaPin, togliPin, azzeraTentativi,
    passkeyDisponibile, attivaPasskey, togliPasskey, nomeBiometria, apriImpostazioni, proponi,
    chiudi, get aperto() { return Boolean(velo); },
  };
})();
