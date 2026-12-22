// Cho app mở được khi mất mạng. Trang và đề: ưu tiên bản mới trên mạng; thư viện: dùng bản đã lưu.
const CACHE = 'on-tap-12-v1';
const PAGES = ['./', 'de-them.js'];
const ASSETS = ['mathjax/tex-mml-chtml.js', 'manifest.webmanifest', 'icons/icon-192.png',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_AMS-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Calligraphic-Bold.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Calligraphic-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Fraktur-Bold.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Fraktur-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Bold.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Italic.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Math-BoldItalic.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Math-Italic.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Math-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Bold.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Italic.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Script-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Size1-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Size2-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Size3-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Size4-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Typewriter-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Vector-Bold.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Vector-Regular.woff',
  'mathjax/output/chtml/fonts/woff-v2/MathJax_Zero.woff',
];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.allSettled([...PAGES, ...ASSETS].map(url => cache.add(url)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('on-tap-12-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !font) return;
  const library = font || /\/(mathjax|icons)\//.test(url.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? './' : request;
    const saved = await cache.match(key, {ignoreSearch: request.mode === 'navigate'});
    if (library && saved) return saved;
    try {
      const fresh = await fetch(request);
      if (fresh.ok) await cache.put(key, fresh.clone());
      return fresh;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
