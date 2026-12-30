// Keeps a copy of the app itself so /admin and /my-tasks open offline.
// Schedule data is never cached here; the pages keep their own copy.
const CACHE = 'schedule-shell-v1';
const SHELL = '/__schedule-shell';
const TIMEOUT_MS = 5000;

const assetsIn = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];

/** Saves the page and the files it needs, replacing the previous copy only once complete. */
async function save(response) {
  const html = await response.clone().text();
  const assets = assetsIn(html);
  if (assets.length === 0) return;
  const cache = await caches.open(CACHE);
  for (const asset of assets) {
    if (await cache.match(asset)) continue;
    const res = await fetch(asset);
    if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) return;
    await cache.put(asset, res);
  }
  await cache.put(SHELL, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path !== SHELL && !assets.includes(path)) await cache.delete(req);
  }
}

async function refresh() {
  const res = await fetch('/', { cache: 'no-cache' });
  if (res.ok) await save(res);
}

const saved = async (key) => (await caches.open(CACHE)).match(key);

async function page(event) {
  const network = fetch(event.request).then((res) => {
    if (!res.ok) throw new Error('Unavailable');
    return res;
  });
  event.waitUntil(network.then((res) => save(res.clone())).catch(() => undefined));
  const fallback = await saved(SHELL);
  if (!fallback) return network.catch(() => fetch(event.request));
  const timeout = new Promise((resolve) => setTimeout(() => resolve(fallback), TIMEOUT_MS));
  return Promise.race([network.catch(() => fallback), timeout]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(refresh().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('schedule-shell-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'refresh') event.waitUntil(refresh().catch(() => undefined));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') event.respondWith(page(event));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(saved(url.pathname).then((hit) => hit || fetch(event.request)));
});
