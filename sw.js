/* Service Worker — يخلي التطبيق يفتح ويشتغل من غير نت */
const CACHE = 'abc-clinic-v6';
const FALLBACK = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مركز إيه بي سي</title><body style="font-family:system-ui;padding:40px;text-align:center;background:#f4f6f8;color:#15242c"><h1 style="font-size:19px">افتح التطبيق مرة واحدة والنت شغال</h1><p style="color:#71838f;font-size:14px">بعد كده هيفتح من غير نت عادي.</p></body></html>';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of ['./index.html', './manifest.json', './']) {
      try { await c.add(new Request(u, { cache: 'reload' })); } catch (_) { /* الملف مش موجود */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
    ]);
    if (res && res.ok) c.put(req, res.clone());
    return res;
  } catch (_) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const root = (await c.match('./index.html')) || (await c.match('./'));
    if (root) return root;
    return new Response(FALLBACK, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // سوبابيز وأي حاجة برّه السيرفر: بتعدي زي ما هي
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req)); return; }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) {
      fetch(req).then((r) => { if (r && r.ok) c.put(req, r.clone()); }).catch(() => {});
      return hit;
    }
    try {
      const r = await fetch(req);
      if (r && r.ok) c.put(req, r.clone());
      return r;
    } catch (_) {
      return new Response('', { status: 504 });
    }
  })());
});
