/*
 * Service worker mínimo da Finzup: só serve uma página offline quando a navegação falha.
 * Não guarda dados da API nem páginas do app (dados financeiros precisam estar sempre frescos).
 * Ao mudar este arquivo, suba a versão do cache para descartar a anterior.
 */
const CACHE = 'finzup-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' }))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  // Só navegações de página: rede primeiro; offline, a página simples. O resto passa direto pela rede.
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(OFFLINE_URL).then((res) => res || Response.error())),
  );
});
