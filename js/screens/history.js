// 履歴の画面。会計を新しい順に並べ、いつでも見られる。
// 直せること：取り消す／元に戻す、支払い方法を変える（現金 ↔ PayPay）。
// 商品や数は直さない（取り消して、レジで打ち直す）。会計は消さず、印を付けるだけ。

import { h } from '../dom.js';
import { t, productName } from '../i18n.js';
import { formatYen } from '../money.js';

const clock = (iso) => new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
  .format(new Date(iso));

/**
 * @param {object} opts
 * @param {() => { dates: string[], date: string, sales: Array, products: Array }} opts.getState
 *        dates は会計のある販売日（古い順。今日はいつも入れる）、sales はその日の会計
 * @param {(date: string) => void} opts.onDate          日付を切り替える
 * @param {(sale: object) => void} opts.onVoid          取り消す
 * @param {(sale: object) => void} opts.onRestore       元に戻す
 * @param {(sale: object, method: 'cash'|'paypay') => void} opts.onMethod  支払い方法を変える
 * @param {() => void} opts.onBack
 */
export function createHistory({ getState, onDate, onVoid, onRestore, onMethod, onBack }) {
  const root = h('div', { class: 'history' });

  function render() {
    const { dates, date, sales, products } = getState();
    const byId = new Map(products.map((p) => [p.id, p]));
    const i = dates.indexOf(date);
    const active = sales.filter((s) => !s.voided && s.method !== 'sample');
    const sum = active.reduce((n, s) => n + s.total, 0);

    // 商品名：メニューにあればその名前、なくなった商品はIDのまま
    const itemsText = (sale) => sale.items
      .map((item) => `${byId.has(item.productId) ? productName(byId.get(item.productId)) : item.productId} ×${item.qty}`)
      .join('、');

    const row = (sale) => {
      const isSample = sale.method === 'sample';
      return h('li', { class: 'history-row' + (sale.voided ? ' is-voided' : ''), 'data-id': sale.id }, [
        h('span', { class: 'history-time' }, clock(sale.at)),
        h('span', { class: 'history-main' }, [
          h('span', { class: 'history-head' }, [
            h('span', { class: 'history-method method-' + sale.method }, t(sale.method)),
            !isSample && h('strong', { class: 'history-total' }, formatYen(sale.total)),
            sale.voided && h('span', { class: 'history-voided' }, t('voided')),
          ]),
          h('span', { class: 'history-items' }, itemsText(sale)),
        ]),
        h('span', { class: 'history-actions' }, [
          !sale.voided && !isSample && h('button', {
            type: 'button', class: 'quiet',
            onclick: () => onMethod(sale, sale.method === 'cash' ? 'paypay' : 'cash'),
          }, sale.method === 'cash' ? t('toPaypay') : t('toCash')),
          sale.voided
            ? h('button', { type: 'button', onclick: () => onRestore(sale) }, t('restore'))
            : h('button', { type: 'button', class: 'danger', onclick: () => onVoid(sale) }, t('undo')),
        ]),
      ]);
    };

    root.replaceChildren(
      h('div', { class: 'history-bar' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: onBack }, t('backToRegister')),
        h('h1', { class: 'history-title' }, t('history')),
        h('div', { class: 'history-date' }, [
          h('button', { type: 'button', class: 'step-btn', 'aria-label': '◀', disabled: i <= 0, onclick: () => onDate(dates[i - 1]) }, '◀'),
          h('span', { class: 'history-day' }, date),
          h('button', { type: 'button', class: 'step-btn', 'aria-label': '▶', disabled: i < 0 || i >= dates.length - 1, onclick: () => onDate(dates[i + 1]) }, '▶'),
        ]),
        h('span', { class: 'history-sum' }, `${t('salesN').replace('{n}', active.length)}　${formatYen(sum)}`),
      ]),
      h('ul', { class: 'history-list' },
        sales.length
          ? [...sales].reverse().map(row)   // 新しい順
          : h('li', { class: 'history-empty' }, t('noSales'))),
    );
  }

  render();
  return { el: root, refresh: render };
}
