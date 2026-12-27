// 端末の中の記録（IndexedDB）。会計はまずここに書き、つながっているときにシートへ送る。
//   sales … 会計（1件＝1レコード。形は sales.js を参照）
//   kv    … そのほかの覚え書き（設定、焼いた数、朝の釣り銭など。後のステップで使う）

const DB_NAME = 'kassa';
const DB_VERSION = 1;

let dbPromise = null;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('sales')) {
        const sales = db.createObjectStore('sales', { keyPath: 'id' });
        sales.createIndex('saleDate', 'saleDate');
      }
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('データベースを開けません（ほかのタブが使用中）'));
  });
  return dbPromise;
}

/** 1回のまとまった読み書き。work(store) の戻り値（IDBRequest か値）が結果になる。 */
async function withStore(storeName, mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    let result;
    const out = work(tx.objectStore(storeName), (value) => { result = value; });
    if (out instanceof IDBRequest) out.onsuccess = () => { result = out.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('記録が中断されました'));
  });
}

// ---------- 会計 ----------

/** 会計を記録する。同じIDがすでにあれば失敗する（二重に書かない）。 */
export function addSale(sale) {
  return withStore('sales', 'readwrite', (store) => store.add(sale)).then(() => sale);
}

export function getSale(id) {
  return withStore('sales', 'readonly', (store) => store.get(id));
}

/** その販売日の会計すべて（古い順） */
export async function listSales(saleDate) {
  const sales = await withStore('sales', 'readonly', (store) => store.index('saleDate').getAll(saleDate));
  return sales.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/**
 * 会計を取り消す（消さずに、取り消しの印を付ける）。
 * @returns 取り消したあとの記録。見つからない・すでに取り消し済みなら null。
 */
export function voidSale(id, now = new Date()) {
  return withStore('sales', 'readwrite', (store, setResult) => {
    setResult(null);
    const req = store.get(id);
    req.onsuccess = () => {
      const sale = req.result;
      if (!sale || sale.voided) return;
      const next = { ...sale, voided: true, voidedAt: now.toISOString(), dirty: true };
      store.put(next);
      setResult(next);
    };
  });
}

/**
 * 会計を書き換える（履歴の画面から：元に戻す、支払い方法を変える）。
 * change(sale) が返した記録を保存し、「まだ送っていない」印を付ける。null を返せば何もしない。
 * @returns 書き換えたあとの記録。見つからない・何もしなかったら null。
 */
export function updateSale(id, change) {
  return withStore('sales', 'readwrite', (store, setResult) => {
    setResult(null);
    const req = store.get(id);
    req.onsuccess = () => {
      const next = req.result ? change(req.result) : null;
      if (!next) return;
      const saved = { ...next, id, dirty: true };
      store.put(saved);
      setResult(saved);
    };
  });
}

/** 端末の中の会計すべて */
export function allSales() {
  return withStore('sales', 'readonly', (store) => store.getAll());
}

/** まだシートに送っていない会計の件数（練習の会計は送らないので数えない） */
export async function countUnsent() {
  return (await allSales()).filter((s) => s.dirty && !s.practice).length;
}

/** 条件に合う会計を端末から消す（練習の記録を消す・すべて消す、のためだけに使う） */
export function deleteSalesWhere(match) {
  return withStore('sales', 'readwrite', (store, setResult) => {
    let n = 0;
    setResult(0);
    store.openCursor().onsuccess = (e) => {
      const cursor = e.target.result;
      if (!cursor) return;
      if (match(cursor.value)) { cursor.delete(); setResult(++n); }
      cursor.continue();
    };
  });
}

// ---------- そのほかの覚え書き ----------

export function kvGet(key) {
  return withStore('kv', 'readonly', (store) => store.get(key));
}

export function kvSet(key, value) {
  return withStore('kv', 'readwrite', (store) => store.put(value, key));
}

/** 名前が条件に合う覚え書きを、[{ key, value }] で返す */
export function kvEntriesWhere(matchKey) {
  return withStore('kv', 'readonly', (store, setResult) => {
    const out = [];
    setResult(out);
    store.openCursor().onsuccess = (e) => {
      const cursor = e.target.result;
      if (!cursor) return;
      if (matchKey(String(cursor.key))) out.push({ key: String(cursor.key), value: cursor.value });
      cursor.continue();
    };
  });
}

/**
 * シートに送れた印を付ける。送ったあとに中身が変わっていたら付けない（次の送信でもう一度送る）。
 * @param {'sales'|'kv'} storeName
 * @param {IDBValidKey} key
 * @param {object} sent  送ったときの記録そのもの
 */
export function markSent(storeName, key, sent) {
  return withStore(storeName, 'readwrite', (store, setResult) => {
    setResult(false);
    const req = store.get(key);
    req.onsuccess = () => {
      const now = req.result;
      if (!now || JSON.stringify(now) !== JSON.stringify(sent)) return;
      const clean = { ...now, dirty: false };
      if (storeName === 'kv') store.put(clean, key); else store.put(clean);
      setResult(true);
    };
  });
}

/** 名前が条件に合う覚え書きを消す */
export function kvDeleteWhere(matchKey) {
  return withStore('kv', 'readwrite', (store) => {
    store.openKeyCursor().onsuccess = (e) => {
      const cursor = e.target.result;
      if (!cursor) return;
      if (matchKey(String(cursor.key))) store.delete(cursor.key);
      cursor.continue();
    };
  });
}

/** ブラウザに、この記録を勝手に消さないよう頼む（断られても動く） */
export async function askToKeepData() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
