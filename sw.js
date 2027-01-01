const CACHE_NAME = 'ssiro-yt-os-v271';
const SHARE_CACHE = 'ssiro-share';
const CORE_ASSETS = ['./', './index.html', './manifest.json?v=260', './icon-192.png', './icon-512.png', './icons/icon-192.png?v=190', './icons/icon-512.png?v=190', './icons/maskable-192.png?v=190', './icons/maskable-512.png?v=190', './icons/apple-touch-icon.png?v=190', './icons/favicon-32.png?v=190', './icons/favicon.ico?v=190', './icons/logo-full.png?v=190',
  './styles/main.css?v=271',
  './js/00-lock.js?v=271', './js/00b-auth-gate.js?v=271', './js/01-state-sync.js?v=271', './js/01c-firebase-sync.js?v=271', './js/02k-title-writer.js?v=271', './js/02-utils-analytics.js?v=271', './js/02b-ai-progress.js?v=271', './js/02c-yt-quota.js?v=271', './js/02d-layout-order.js?v=271', './js/02e-runner.js?v=271', './js/02f-device.js?v=271', './js/02g-mobile-ui.js?v=271', './js/02h-presence.js?v=271', './js/02i-meta-parts.js?v=271', './js/02j-desc-keep.js?v=271', './js/03-ai-youtube-bridge.js?v=271', './js/03b-exe-ai-panel.js?v=271', './js/03c-ai-run.js?v=271', './js/04-thumbnail-engine.js?v=271', './js/04b-thumb-concepts.js?v=271', './js/04c-thumb-plan.js?v=271', './js/04d-thumb-blueprint.js?v=271', './js/04e-thumb-direct.js?v=271', './js/04f-photo-real.js?v=271', './js/05-comment-repurpose-nav.js?v=271', './js/06-views-core.js?v=271', './js/07-views-studio.js?v=271', './js/07b-planner.js?v=271', './js/07d-research.js?v=271', './js/07e-clipstudio.js?v=271', './js/07f-upload-autopilot.js?v=271', './js/07g-comment-monitor.js?v=271', './js/07h-revenue.js?v=271', './js/07i-chat.js?v=271', './js/07j-manager.js?v=271', './js/07k-playlists.js?v=271', './js/07l-worker.js?v=271', './js/07m-locker.js?v=271', './js/07n-credits.js?v=271', './js/08-app-init.js?v=271',
  './vendor/tailwind.min.css', './vendor/chart.umd.min.js', './vendor/lucide.min.js', './vendor/qrcode.js?v=245', './vendor/firebase/app.js', './vendor/firebase/auth.js', './vendor/firebase/firestore.js', './fonts/Khand-Bold.ttf', './fonts/Teko-Bold.ttf', './fonts/poppins-devanagari-400-normal.woff2', './fonts/poppins-devanagari-500-normal.woff2', './fonts/poppins-devanagari-600-normal.woff2', './fonts/poppins-latin-400-normal.woff2', './fonts/poppins-latin-500-normal.woff2', './fonts/poppins-latin-600-normal.woff2'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then((c) =>
      Promise.all(CORE_ASSETS.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== SHARE_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  // v260, phone: a finished thumbnail shared from the ChatGPT / Gemini app ("Share" -> SSIRO YT OS) waits here for the page
  if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/share-in')) {
    e.respondWith((async () => {
      try {
        const files = (await e.request.formData()).getAll('image').filter((f) => f && /^image\//.test(f.type)).slice(0, 3);
        const c = await caches.open(SHARE_CACHE);
        await Promise.all(files.map((f, i) => c.put(`./shared-${i}`, new Response(f, { headers: { 'content-type': f.type } }))));
      } catch (err) {}
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Never cache local PC Engine API calls or Google/YouTube API calls
  if (url.port === '5050' || url.hostname.includes('googleapis.com') || url.hostname.includes('generativelanguage')) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  // App shell (.html, .js, .css): Network-First so a single refresh always gets the latest code; static assets: Cache-First
  const isAppShell = e.request.mode === 'navigate' || /\.(html|css|js)$/i.test(url.pathname);
  e.respondWith(caches.open(CACHE_NAME).then(async (c) => {
    const net = fetch(isAppShell ? new Request(e.request, { cache: 'no-cache' }) : e.request)
      .then((res) => { if (res && res.ok) c.put(e.request, res.clone()).catch(() => {}); return res; })
      .catch(() => null);
    if (isAppShell) {
      // weak network: after 5 s the saved copy opens the app (the fresh copy still lands in the cache for next time)
      const netRes = await Promise.race([net, new Promise((r) => setTimeout(() => r(null), 5000))]);
      if (netRes) return netRes;
      const hit = await c.match(e.request);
      if (hit) { e.waitUntil(net); return hit; }
      const late = await net;
      if (late) return late;
      return e.request.mode === 'navigate' ? ((await c.match('./index.html')) || Response.error()) : Response.error();
    }
    const hit = await c.match(e.request);
    if (hit) { e.waitUntil(net); return hit; }
    const netRes = await net;
    if (netRes) return netRes;
    return Response.error();
  }));
});
