const CACHE_NAME = 'ssiro-yt-os-v54';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png',
  './styles/main.css',
  './js/01-state-sync.js', './js/02-utils-analytics.js', './js/03-ai-youtube-bridge.js', './js/04-thumbnail-engine.js',
  './js/05-comment-repurpose-nav.js', './js/06-views-core.js', './js/07-views-studio.js', './js/08-app-init.js',
  './vendor/tailwind.min.css', './vendor/chart.umd.min.js', './vendor/lucide.min.js', './vendor/pdf.min.js', './vendor/pdf.worker.min.js', './vendor/mammoth.browser.min.js', './fonts/Khand-Bold.ttf', './fonts/Teko-Bold.ttf', './fonts/poppins-devanagari-400-normal.woff2', './fonts/poppins-devanagari-500-normal.woff2', './fonts/poppins-devanagari-600-normal.woff2', './fonts/poppins-latin-400-normal.woff2', './fonts/poppins-latin-500-normal.woff2', './fonts/poppins-latin-600-normal.woff2'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Never cache local PC Engine API calls or Google/YouTube API calls
  if (url.port === '5050' || url.hostname.includes('googleapis.com') || url.hostname.includes('generativelanguage')) {
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
