/* Gerges Games — service worker: الصفحات من الشبكة الأول، والملفات الثابتة من الكاش */
const VERSION = 'gerges-v113';
const CACHE = 'gerges-' + VERSION;
const SHELL = [
  '/',
  '/index.html',
  '/channel.html',
  '/login.html',
  '/signup.html',
  '/games.html',
  '/matches.html',
  '/welcome.html',
  '/books.html',
  '/videos.html',
  '/reader.html',
  '/explainers.html',
  '/assets/books.json',
  '/assets/explainers.json',
  '/assets/video/explainer-poster.jpg',
  '/assets/guard.js',
  '/assets/accounts.js',
  '/assets/games.js',
  '/manifest.json',
  '/channels.json',
  '/assets/banner.jpg',
  '/assets/logo-mark.png',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/apple-touch-icon.png',
  '/assets/auth.js',
  '/assets/cloud.js',
  '/assets/chat.js',
  '/assets/notes.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('gerges-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  /* أي حاجة بره الموقع (السحابة، يوتيوب، الخطوط، البروكسيات): سيبها للشبكة */
  if (url.origin !== self.location.origin) return;
  /* ملف التطبيق (APK) مش بيتكاش — تحميل مباشر من الشبكة */
  if (url.pathname.indexOf('/app/') === 0) return;

  /* التنقل بين الصفحات: الشبكة الأول، ولو وقعت رجّع آخر نسخة */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const shell = await caches.match('/index.html');
        return shell || Response.error();
      }
    })());
    return;
  }

  /* ملفات البيانات (JSON) اللي بتتغير كتير: الشبكة الأول عشان التحديثات تبان فورًا */
  const DATA = ['/assets/explainers.json', '/assets/books.json', '/channels.json'];
  if (DATA.indexOf(url.pathname) !== -1) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) { const c = await caches.open(CACHE); c.put(req, fresh.clone()).catch(() => {}); }
        return fresh;
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        return cached || Response.error();
      }
    })());
    return;
  }

  /* الملفات الثابتة: الكاش الأول مع تحديث في الخلفية */
  e.respondWith((async () => {
    /* مطابقة بالظبط (من غير ignoreSearch) عشان ملفات ?v= ما تخلطش مع بعض */
    const cached = await caches.match(req);
    const network = fetch(req).then((res) => {
      if (res && res.ok) {
        caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => {});
      }
      return res;
    }).catch(() => null);
    return cached || (await network) || Response.error();
  })());
});
