// Pulla Poski kassa — Service Worker（電波がなくてもアプリを開けるようにする）
//
// しくみ：
// - はじめて開いたときに、アプリのファイルをすべて端末にしまう（下の FILES）。
// - つながっているときは、いつも新しいファイルを取りに行き、しまってある分も新しくする。
//   3秒たっても返事がない・つながらないときは、しまってある分で開く。
// - シートへの送信（ほかのサイトあて）や、読むだけでない通信には手を出さない。
//
// ファイルを足したときは、下の FILES にも足す（足し忘れても、一度つながった状態で開けばしまわれる）。

// 版の番号。アプリのファイルを直して上げ直すたびに、ここを1つ増やす。
// 増やすと、端末がしまってあるファイルをすべて取り直す（古いファイルが残らない）。
const VERSION = 3;

const CACHE = 'kassa-files';
const WAIT_MS = 3000;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'fonts/Quicksand-wght.ttf',
  'fonts/MPLUSRounded1c-Regular.ttf',
  'fonts/MPLUSRounded1c-Bold.ttf',
  'img/band.svg',
  'img/flag-fi.svg',
  'img/flag-gb.svg',
  'img/flag-jp.svg',
  'img/logo-plum.svg',
  'img/logo-cream.svg',
  'img/uso-bird.png',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-512.png',
  'js/main.js',
  'js/api.js',
  'js/band.js',
  'js/cart.js',
  'js/db.js',
  'js/dialog.js',
  'js/dom.js',
  'js/i18n.js',
  'js/menu.js',
  'js/money.js',
  'js/offline.js',
  'js/reservations.js',
  'js/sales.js',
  'js/sound.js',
  'js/stock.js',
  'js/summary.js',
  'js/sync.js',
  'js/screens/bill.js',
  'js/screens/cash.js',
  'js/screens/closing.js',
  'js/screens/history.js',
  'js/screens/opening.js',
  'js/screens/register.js',
  'js/screens/reservations.js',
  'js/screens/settings.js',
  'js/screens/thanks.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // ブラウザの古い控えを使わず、いまのファイルを取ってしまう
    await Promise.all(FILES.map(async (path) => {
      const res = await fetch(new Request(path, { cache: 'reload' }));
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      await cache.put(path, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 前の版が作った別の名前のしまい場所があれば片づける
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // 読むだけの、このアプリ自身のファイルだけを扱う（シートへの送信などは素通し）
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WAIT_MS);
  try {
    const res = await fetch(req, { cache: 'no-cache', signal: ctrl.signal });
    // 返事が届きはじめたら、もう待ち時間では打ち切らない（中身が大きくても、新しいほうを最後まで使う）
    clearTimeout(timer);
    // うまく取れたファイルは、しまってある分を新しくする（写真もここでしまわれる）
    // （一部分だけの返事＝206 はしまえないので、まるごと届いたものだけ）
    // しまい終わるのは待たない。しまうのに失敗しても、新しい返事はそのまま使う。
    if (res.status === 200) cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    // 画面そのものを開こうとしていたら、しまってある入口を返す
    if (req.mode === 'navigate') {
      const index = await cache.match('index.html');
      if (index) return index;
    }
    return Response.error();
  } finally {
    clearTimeout(timer);
  }
}
