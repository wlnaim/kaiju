// Service worker: precachea todos los recursos y sirve sin conexion (stale-while-revalidate).
const CACHE = 'ctk-proto-v1';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'src/main.js',
  'src/data/characters.js',
  'src/data/scenes.js',
  'src/sim/config.js',
  'src/sim/grid.js',
  'src/sim/levelLogic.js',
  'src/sim/levels.js',
  'src/sim/physics.js',
  'src/sim/quiz.js',
  'src/sim/score.js',
  'src/sim/sim.js',
  'src/sim/world.js',
  'src/ui/hud.js',
  'src/ui/play.js',
  'src/ui/render.js',
  'src/ui/screens.js',
  'src/ui/storage.js',
  'assets/scenes/esc01.webp',
  'assets/scenes/esc02.webp',
  'assets/scenes/esc03.webp',
  'assets/scenes/esc04.webp',
  'assets/scenes/esc05.webp',
  'assets/scenes/esc06.webp',
  'assets/scenes/esc07.webp',
  'assets/scenes/esc08.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
      return hit || net;
    }),
  );
});
