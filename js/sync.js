// シートへの送信。
// - 会計はまず端末の中に記録してあり、ここでは「まだ送っていない」印（dirty）の付いたものを送る。
// - 送れたら印を外す。送れなかったら印は残り、あとで自動でもう一度送る。
// - 同じ会計を2回送っても、シートの側が会計IDで見分けて二重に書かない（取り消しや変更は同じ行を書き換える）。
// - 練習の会計と、練習の日の覚え書きは送らない。

import { allSales, kvEntriesWhere, markSent } from './db.js';
import { callApi } from './api.js';
import { isReservationKey } from './reservations.js';

const CHUNK = 40;            // 1回に送る会計の数
const RETRY_MS = 60 * 1000;  // 未送信があるあいだ、この間隔で送り直す
const KICK_MS = 1500;        // 会計のあと、少し待ってから送る（続けて打つあいだは送らない）

const isRealDay = (key) => key.startsWith('day:');

/** まだ送っていないもの：{ sales: [...], days: [{ key, value }] } */
export async function pending() {
  const [sales, days, reservations] = await Promise.all([allSales(), kvEntriesWhere(isRealDay), kvEntriesWhere(isReservationKey)]);
  return {
    sales: sales.filter((s) => s.dirty && !s.practice).sort((a, b) => (a.at < b.at ? -1 : 1)),
    days: days.filter((d) => d.value?.dirty),
    reservations: reservations.filter((r) => r.value?.dirty),
  };
}

/** まだ送っていない件数（会計＋その日の覚え書き＋予約） */
export async function countPending() {
  const p = await pending();
  return p.sales.length + p.days.length + p.reservations.length;
}

// シートに送る形（端末の中だけで使う印は外す）
const saleBody = (s) => ({
  id: s.id, at: s.at, saleDate: s.saleDate, method: s.method, total: s.total,
  received: s.received, change: s.change, voided: !!s.voided, voidedAt: s.voidedAt ?? null,
  items: s.items,
});
const reservationBody = (r) => ({
  id: r.id, date: r.date, name: r.name, items: r.items, memo: r.memo, status: r.status,
  saleId: r.saleId ?? null, updatedAt: r.updatedAt ?? null,
});
const dayBody = (d) => ({
  date: d.date, float: d.float ?? null, openedAt: d.openedAt ?? null, closedAt: d.closedAt ?? null,
  baked: d.baked ?? {},
});

/**
 * @param {object} opts
 * @param {() => { url: string, key: string }} opts.getSettings
 * @param {(state: { sending: boolean }) => void} opts.onChange  送信の前後に呼ぶ（件数の表示を直す）
 */
export function createSync({ getSettings, onChange = () => {}, fetchFn }) {
  let running = null;   // 送信の途中なら、その Promise
  let kickTimer = null;

  // 送れるだけ送る。戻り値：{ ok: true, sent } か { ok: false, error }（ApiError）
  async function run() {
    const settings = getSettings();
    if (!settings?.url || !settings?.key) return { ok: false, error: Object.assign(new Error('not-set'), { code: 'not-set' }) };

    let sent = 0;
    try {
      const { sales, days, reservations } = await pending();

      // その日の覚え書き（焼いた数・釣り銭・開店と閉店の時刻）
      if (days.length) {
        const res = await callApi(settings, 'sync', { days: days.map((d) => dayBody(d.value)) }, { timeoutMs: 30000, fetchFn });
        const done = new Set(res.dayDates ?? []);
        for (const d of days) {
          if (done.has(d.value.date) && await markSent('kv', d.key, d.value)) sent++;
        }
      }

      // 会計（古い順に、少しずつ）
      for (let i = 0; i < sales.length; i += CHUNK) {
        const part = sales.slice(i, i + CHUNK);
        const res = await callApi(settings, 'sync', { sales: part.map(saleBody) }, { timeoutMs: 30000, fetchFn });
        const done = new Set(res.saleIds ?? []);
        for (const s of part) {
          if (done.has(s.id) && await markSent('sales', s.id, s)) sent++;
        }
      }

      // 予約（端末で直した分）
      if (reservations.length) {
        const res = await callApi(settings, 'sync', { reservations: reservations.map((r) => reservationBody(r.value)) }, { timeoutMs: 30000, fetchFn });
        const done = new Set(res.reservationIds ?? []);
        for (const r of reservations) {
          if (done.has(r.value.id) && await markSent('kv', r.key, r.value)) sent++;
        }
      }
      return { ok: true, sent };
    } catch (error) {
      return { ok: false, error, sent };
    }
  }

  /** いますぐ送る（途中なら、それが終わるのを待って結果を返す） */
  function syncNow() {
    clearTimeout(kickTimer);
    kickTimer = null;
    if (!running) {
      onChange({ sending: true });
      running = run().finally(() => {
        running = null;
        onChange({ sending: false });
      });
    }
    return running;
  }

  /** 記録が変わったあとに呼ぶ：少し待ってから送る */
  function kick() {
    clearTimeout(kickTimer);
    kickTimer = setTimeout(() => { syncNow(); }, KICK_MS);
  }

  // 未送信が残っていれば、自動で送り直す：一定の間隔・電波が戻ったとき・画面に戻ったとき
  async function retryIfPending() {
    if (running || navigator.onLine === false) return;
    if ((await countPending().catch(() => 0)) > 0) syncNow();
  }
  setInterval(retryIfPending, RETRY_MS);
  window.addEventListener('online', retryIfPending);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) retryIfPending(); });

  return { syncNow, kick, retryIfPending };
}
