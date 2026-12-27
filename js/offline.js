// オフラインで開けるようにする登録と、画面を消さない仕組み（Wake Lock）。

// ---------- Service Worker ----------

/** アプリのファイルを端末にしまう仕組みを登録する（https か localhost でだけ動く） */
export async function registerOffline() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
    return true;
  } catch (e) {
    console.info('オフラインの準備ができませんでした:', e);
    return false;
  }
}

/** オフラインで開ける状態か：'ready' できている / 'preparing' 準備中 / 'none' 使えない */
export async function offlineState() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return 'none';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return 'none';
    if (!reg.active) return 'preparing';
    const cache = await caches.open('kassa-files');
    return (await cache.match('js/main.js')) ? 'ready' : 'preparing';
  } catch {
    return 'none';
  }
}

// ---------- 画面を消さない ----------

let lock = null;
let wanted = false;

async function acquire() {
  if (!wanted || lock || document.hidden || !('wakeLock' in navigator)) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch {
    lock = null;   // 電池が少ないときなどは断られる。次に画面へ戻ったときにもう一度頼む
  }
}

/** アプリを開いているあいだ、画面を消さないように頼む。ほかのアプリから戻ったときも頼み直す。 */
export function keepScreenOn() {
  wanted = true;
  acquire();
  document.addEventListener('visibilitychange', acquire);
  // 端末によっては、触ったあとでないと受け付けない
  document.addEventListener('pointerdown', acquire);
}

/** 画面を消さない状態か：'on' 効いている / 'off' 効いていない / 'none' この端末では使えない */
export function screenLockState() {
  if (!('wakeLock' in navigator)) return 'none';
  return lock ? 'on' : 'off';
}
