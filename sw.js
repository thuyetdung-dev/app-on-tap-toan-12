// Cho app mở được khi mất mạng. Trang và đề: ưu tiên bản mới trên mạng; thư viện: dùng bản đã lưu.
const CACHE = 'on-tap-12-v13';
const PAGES = ['./', 'de-them.js', 'cau-hinh.js', 'doi-so.js', 'nguyen-ham.js', 'nap-de.js', 'giao-vien.html', 'giao-vien.css', 'giao-vien.js'];
const ASSETS = ['mathjax/tex-mml-chtml.js', 'manifest.webmanifest', 'icons/icon-192.png',
  'fonts/lexend-latin-wght-normal.woff2', 'fonts/lexend-vietnamese-wght-normal.woff2',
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
  if (url.origin !== location.origin) return;
  const library = /\/(mathjax|icons|fonts)\//.test(url.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = request.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
    const key = page ? './' : request;
    const saved = await cache.match(key, {ignoreSearch: page});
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
