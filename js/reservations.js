// 予約。シートの「予約」と同じ中身を、端末の中にも持つ（電波がなくても見られるように）。
// - 端末で直した予約には「まだ送っていない」印（dirty）を付け、会計と同じ仕組みでシートに送る。
// - シートから取り直したとき、印の付いた予約は端末のほうを残す（直したばかりの中身を消さない）。
// - お客さまの名前が入るので、コードにも画面の外にも出さない。合言葉を入れた端末でだけ見られる。
//
// 予約の形：{ id, date:'YYYY-MM-DD', name, items:[{ id, qty }], memo, status:'open'|'done'|'cancelled', saleId, updatedAt, dirty }

import { kvSet, kvEntriesWhere, kvDeleteWhere } from './db.js';
import { newId } from './sales.js';
import { hasPrice } from './menu.js';

const PREFIX = 'res:';
export const isReservationKey = (key) => typeof key === 'string' && key.startsWith(PREFIX);
export const reservationKey = (id) => PREFIX + id;

export function newReservation(date) {
  return { id: newId(), date, name: '', items: [], memo: '', status: 'open', saleId: null, updatedAt: null, dirty: true };
}

/** シートから来た予約を、アプリの形にそろえる */
export function normalizeReservations(list) {
  return (Array.isArray(list) ? list : [])
    .filter((r) => r && typeof r.id === 'string' && r.id.trim() !== '')
    .map((r) => ({
      id: r.id.trim(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '') ? r.date : '',
      name: String(r.name ?? '').trim(),
      items: (Array.isArray(r.items) ? r.items : [])
        .filter((item) => item && typeof item.id === 'string' && Number.isInteger(item.qty) && item.qty > 0)
        .map((item) => ({ id: item.id, qty: item.qty })),
      memo: String(r.memo ?? '').trim(),
      status: ['done', 'cancelled'].includes(r.status) ? r.status : 'open',
      saleId: r.saleId || null,
      updatedAt: r.updatedAt ?? null,
      dirty: false,
    }));
}

/**
 * 端末の予約と、シートから取った予約を合わせる。
 * - シートにある予約：端末でまだ送っていない直しがあれば端末のほう、なければシートのほう。
 * - シートにない予約：まだ送っていないもの（端末で足したばかり）だけ残す。送り済みなら、シートで消されたので外す。
 */
export function mergeReservations(local, remote) {
  const mine = new Map(local.map((r) => [r.id, r]));
  const seen = new Set();
  const merged = normalizeReservations(remote).map((r) => {
    seen.add(r.id);
    const here = mine.get(r.id);
    return here?.dirty ? here : r;
  });
  return [...merged, ...local.filter((r) => r.dirty && !seen.has(r.id))];
}

/** 並べる順：受け取り日の早い順（日付なしは最後）→ 名前 */
export function sortReservations(list) {
  return [...list].sort((a, b) =>
    (a.date || '9999') < (b.date || '9999') ? -1 : (a.date || '9999') > (b.date || '9999') ? 1 : a.name.localeCompare(b.name, 'ja'));
}

/** 予約の合計（値段のわかる商品だけ足す） */
export function reservationTotal(res, products) {
  const priceOf = new Map(products.map((p) => [p.id, p.price]));
  return res.items.reduce((sum, item) => sum + (Number.isFinite(priceOf.get(item.id)) ? priceOf.get(item.id) * item.qty : 0), 0);
}

/** 今日のレジで売れない商品（今日のメニューにない・値段が決まっていない）の行 */
export function unsellableItems(res, menu) {
  return res.items.filter((item) => !menu.some((p) => p.id === item.id && hasPrice(p)));
}

// ---------- 端末の中の記録 ----------

export async function loadReservations() {
  return (await kvEntriesWhere(isReservationKey)).map((e) => e.value);
}

/** 予約を保存する（まだシートに送っていない印を付ける） */
export async function saveReservation(res, now = new Date()) {
  const next = { ...res, updatedAt: now.toISOString(), dirty: true };
  await kvSet(reservationKey(next.id), next);
  return next;
}

/** シートから取った予約で、端末の中を入れ替える。合わせたあとの一覧を返す。 */
export async function applyRemoteReservations(remote) {
  const merged = mergeReservations(await loadReservations(), remote);
  const keep = new Set(merged.map((r) => reservationKey(r.id)));
  await kvDeleteWhere((key) => isReservationKey(key) && !keep.has(key));
  for (const r of merged) if (!r.dirty) await kvSet(reservationKey(r.id), r);
  return merged;
}
