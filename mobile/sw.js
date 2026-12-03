/* ==========================================================================
   Service worker: fa funzionare la versione per telefono anche senza rete
   (per esempio a bordo campo). Prima prova la rete, così le novità arrivano
   subito; se non c'è rete usa la copia salvata.
   I dati degli schemi stanno nella copia del telefono (localStorage).
   ========================================================================== */
const CACHE = "playbook-mobile-m27";
const FILE = [
  "./", "index.html", "mobile.css?v=m19", "campo.js?v=m19", "mobile.js?v=m21", "../blocco.js?v=m1", "../blocco.css?v=m2", "editor.js?v=m14", "proposte.js?v=m3", "manifest.json",
  "../config.js?v=m1", "../lib/supabase.js", "../filigrana.js?v=m12", "../pedine.js?v=m16", "../depth.js?v=m1", "../linea.js?v=m2", "../campo-extra.js?v=m1", "../speciali.js?v=m15", "../avversari.js?v=m15", "../annotazioni.js?v=m7", "../formazioni.js?v=m14", "../regole.js?v=m14",
  "../categorie.js?v=m14", "../tracce.js?v=m16", "../animazione.js?v=m14", "../cloud.js?v=m3", "../partite.js?v=m2", "../partite.css?v=m1", "gara.js?v=m1", "../quiz.js?v=m2", "../quiz.css?v=m1", "../icon-180.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  // Via le copie delle versioni vecchie
  e.waitUntil(caches.keys()
    .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith("playbook-mobile-") && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // Solo i file dell'app (non Supabase, non altri siti)
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((risposta) => {
        const copia = risposta.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return risposta;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match("index.html")))
  );
});
