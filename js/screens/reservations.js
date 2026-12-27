// 予約の画面（設定の画面から開く。店の人だけが見る）。
// 一覧：受け取り日の早い順。「会計へ」で中身をレジの注文に入れる（レジで数を直してから会計できる）。
// 直す：受け取り日・お名前・メモ・商品と数。予約は消さず、「取り消し」の印を付ける。

import { h } from '../dom.js';
import { t, productName } from '../i18n.js';
import { formatYen } from '../money.js';
import { changeQty } from '../cart.js';
import { sortReservations, reservationTotal, newReservation } from '../reservations.js';

/**
 * @param {object} opts
 * @param {() => { list: Array, products: Array, today: string, note: string, busy: boolean }} opts.getState
 *        list は予約すべて、products は名前と値段を引くための商品（値段のあるものを直す画面に並べる）
 * @param {(res: object) => void} opts.onPay             会計へ
 * @param {(res: object) => Promise<void>} opts.onSave   保存（足す・直す・取り消す・予約に戻す）
 * @param {() => void} opts.onRefetch                    シートから取り直す
 * @param {() => void} opts.onBack
 */
export function createReservations({ getState, onPay, onSave, onRefetch, onBack }) {
  const root = h('div', { class: 'history reservations' });
  let showAll = false;   // 受け取り済み・取り消しも見る
  let draft = null;      // 直している予約（一覧のときは null）

  const statusLabel = { done: 'resDone', cancelled: 'resCancelled' };

  function renderList() {
    const { list, products, today, note, busy } = getState();
    const byId = new Map(products.map((p) => [p.id, p]));
    const shown = sortReservations(list.filter((r) => showAll || r.status === 'open'));
    const openCount = list.filter((r) => r.status === 'open').length;

    const itemsText = (res) => res.items
      .map((item) => `${byId.has(item.id) ? productName(byId.get(item.id)) : item.id} ×${item.qty}`)
      .join('、');

    const row = (res) => {
      const open = res.status === 'open';
      const total = reservationTotal(res, products);
      return h('li', { class: 'history-row' + (open ? '' : ' is-voided'), 'data-id': res.id }, [
        h('span', { class: 'res-date' + (res.date === today ? ' is-today' : '') },
          res.date === today ? t('today') : res.date ? res.date.slice(5).replace('-', '/') : t('noDate')),
        h('span', { class: 'history-main' }, [
          h('span', { class: 'history-head' }, [
            h('strong', { class: 'res-name' }, res.name || '―'),
            total > 0 && h('span', { class: 'res-total' }, formatYen(total)),
            !open && h('span', { class: 'history-voided' }, t(statusLabel[res.status])),
          ]),
          h('span', { class: 'history-items' }, itemsText(res) || '―'),
          res.memo && h('span', { class: 'res-memo' }, res.memo),
        ]),
        h('span', { class: 'history-actions' }, open
          ? [
              h('button', { type: 'button', class: 'quiet', onclick: () => { draft = structuredClone(res); render(); } }, t('edit')),
              h('button', { type: 'button', class: 'primary', disabled: res.items.length === 0, onclick: () => onPay(res) }, t('toCheckout')),
            ]
          : [h('button', { type: 'button', onclick: () => onSave({ ...res, status: 'open', saleId: null }) }, t('reopenRes'))]),
      ]);
    };

    root.replaceChildren(
      h('div', { class: 'history-bar' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: onBack }, t('backToRegister')),
        h('h1', { class: 'history-title' }, `${t('reservations')}　${t('resCount').replace('{n}', openCount)}`),
        h('span', { class: 'res-note' }, note),
        h('button', { type: 'button', class: 'quiet', disabled: busy, onclick: onRefetch }, t('refetch')),
        h('button', { type: 'button', class: 'switch' + (showAll ? ' is-on' : ''), 'aria-pressed': String(showAll),
          onclick: () => { showAll = !showAll; render(); } }, t('showDone')),
        h('button', { type: 'button', class: 'primary', onclick: () => { draft = newReservation(today); render(); } }, t('addRes')),
      ]),
      h('ul', { class: 'history-list' },
        shown.length ? shown.map(row) : h('li', { class: 'history-empty' }, t('noRes'))),
    );
  }

  function renderEdit() {
    const { products, list } = getState();
    const isNew = !list.some((r) => r.id === draft.id);
    // 並べる商品：値段のあるもの。予約に入っているのに一覧にない商品（販売をやめた商品など）も出す
    const priced = products.filter((p) => Number.isFinite(p.price));
    const extra = draft.items.filter((item) => !priced.some((p) => p.id === item.id))
      .map((item) => products.find((p) => p.id === item.id) ?? { id: item.id, name: { ja: item.id, fi: item.id, en: item.id }, price: null });
    const qtyOf = (id) => draft.items.find((item) => item.id === id)?.qty ?? 0;
    const step = (id, delta) => { draft.items = changeQty(draft.items, id, delta); render(); };

    const input = (key, props) => h('input', {
      class: 'field', value: draft[key], autocomplete: 'off', spellcheck: 'false',
      oninput: (e) => { draft[key] = e.target.value; }, ...props,
    });
    const save = async (changes = {}) => {
      const res = { ...draft, ...changes, name: draft.name.trim(), memo: draft.memo.trim() };
      draft = null;
      await onSave(res);
    };

    root.replaceChildren(
      h('div', { class: 'history-bar' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: () => { draft = null; render(); } }, t('backToList')),
        h('h1', { class: 'history-title' }, isNew ? t('addRes') : t('editRes')),
        h('span', { class: 'history-sum' }, formatYen(reservationTotal(draft, products))),
      ]),
      h('div', { class: 'res-edit' }, [
        h('section', { class: 'settings-card' }, [
          h('label', { class: 'field-label' }, [t('pickupDate'), input('date', { type: 'date' })]),
          h('label', { class: 'field-label' }, [t('custName'), input('name', { type: 'text' })]),
          h('label', { class: 'field-label' }, [t('memo'), input('memo', { type: 'text' })]),
          h('div', { class: 'settings-buttons is-column' }, [
            h('button', { type: 'button', class: 'primary', onclick: () => save() }, t('save')),
            !isNew && h('button', { type: 'button', class: 'quiet danger', onclick: () => save({ status: 'cancelled' }) }, t('cancelRes')),
          ]),
        ]),
        h('ul', { class: 'history-list res-products' }, [...priced, ...extra].map((p) =>
          h('li', { class: 'history-row', 'data-id': p.id }, [
            h('span', { class: 'history-main' }, [
              h('strong', { class: 'res-name' }, productName(p)),
              h('span', { class: 'history-items' }, Number.isFinite(p.price) ? formatYen(p.price) : '¥ ―'),
            ]),
            h('button', { type: 'button', class: 'step-btn', disabled: qtyOf(p.id) === 0, onclick: () => step(p.id, -1) }, '−'),
            h('span', { class: 'res-qty' + (qtyOf(p.id) === 0 ? ' is-zero' : '') }, qtyOf(p.id)),
            h('button', { type: 'button', class: 'step-btn', onclick: () => step(p.id, +1) }, '＋'),
          ]))),
      ]),
    );
  }

  function render() {
    if (draft) renderEdit(); else renderList();
  }

  render();
  // 打っている途中に外から描き直されても、打ちかけの文字は draft に残っている
  return { el: root, refresh: () => { if (!draft) render(); } };
}
