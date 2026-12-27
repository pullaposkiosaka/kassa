// 請求の画面。商品を選んだあと、お客さまに見せる。
// 左に商品と個数、右に合計。言語の設定に関係なく、日本語を大きく、英語・フィンランド語を小さく。
// 現金：店の人が「次へ」を押して、受け取った金額の画面へ。
// PayPay：「この金額を入力してください」も出し、店の人が「支払いを確認」を押す。

import { h } from '../dom.js';
import { t, productName } from '../i18n.js';
import { formatYen } from '../money.js';

/**
 * @param {object} opts
 * @param {Array<{id: string, qty: number}>} opts.cart
 * @param {Array} opts.menu
 * @param {number} opts.total
 * @param {'cash'|'paypay'} opts.method
 * @param {() => void} opts.onNext  現金は「次へ」、PayPayは「支払いを確認」
 * @param {() => void} opts.onBack  レジに戻る（注文はそのまま）
 */
export function createBill({ cart, menu, total, method, onNext, onBack }) {
  const byId = new Map(menu.map((p) => [p.id, p]));
  const count = cart.reduce((n, line) => n + line.qty, 0);
  const isPayPay = method === 'paypay';

  const rows = cart.map((line) => {
    const p = byId.get(line.id);
    const ja = productName(p, 'ja');
    // 日本語のほかの名前（同じなら出さない）
    const sub = [...new Set([productName(p, 'en'), productName(p, 'fi')])].filter((n) => n && n !== ja).join(' · ');
    return h('li', { class: 'bill-row' }, [
      h('span', { class: 'bill-names' }, [
        h('span', { class: 'bill-name', lang: 'ja' }, ja),
        sub && h('span', { class: 'bill-sub' }, sub),
      ]),
      h('span', { class: 'bill-qty' }, `×${line.qty}`),
      h('span', { class: 'bill-sum' }, formatYen(p.price * line.qty)),
    ]);
  });

  const root = h('div', { class: 'pay-screen bill' + (isPayPay ? ' is-paypay' : '') }, [
    h('section', { class: 'customer bill-card' }, [
      h('ul', { class: 'bill-rows' }, rows),
      h('div', { class: 'bill-total' }, [
        isPayPay && h('div', { class: 'paypay-brand' }, 'PayPay'),
        h('div', { class: 'cust-label' }, [
          h('span', { class: 'cust-ja', lang: 'ja' }, ['合計', h('small', {}, '（税込）')]),
          h('span', { class: 'cust-sub' }, 'Total (tax incl.) · Yhteensä (sis. veron)'),
        ]),
        h('div', { class: 'cust-amount' }, formatYen(total)),
        h('div', { class: 'bill-count' }, [
          h('span', { class: 'bill-count-ja', lang: 'ja' }, `${count}点`),
          h('span', { class: 'cust-sub' }, `${count} ${count === 1 ? 'item' : 'items'} · ${count} kpl`),
        ]),
        isPayPay && h('div', { class: 'paypay-ask' }, [
          h('span', { class: 'paypay-ask-ja', lang: 'ja' }, 'この金額を入力してください'),
          h('span', { class: 'cust-sub' }, 'Please enter this amount · Syötä tämä summa'),
        ]),
      ]),
    ]),
    // 店の人向け
    h('section', { class: 'paypay-staff' }, [
      h('button', { type: 'button', class: 'back-btn', onclick: onBack }, t('back')),
      h('button', { type: 'button', class: 'done primary', onclick: onNext }, isPayPay ? t('confirmPaid') : t('next')),
    ]),
  ]);

  return { el: root };
}
