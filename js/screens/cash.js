// 現金の会計の画面：受け取った金額を入れる（店の人が使う）。請求の画面のあとに出る。
// 上半分：合計 → 押したあとはおつり（足りなければ不足）。
// 下半分：お札と小銭のボタン。「次へ」で、おつりと「Kiitos!」の画面へ。

import { h } from '../dom.js';
import { t } from '../i18n.js';
import { formatYen, cashButtons, settle, COINS } from '../money.js';

// お客さま向けの言葉（3か国語を同時に出す）
const CUSTOMER = {
  total:  { ja: '合計',   note: '（税込）', sub: 'Total (tax incl.) · Yhteensä (sis. veron)' },
  change: { ja: 'おつり', note: '',         sub: 'Change · Vaihtoraha' },
  short:  { ja: '不足',   note: '',         sub: 'Short · Puuttuu' },
};

/**
 * @param {object} opts
 * @param {number} opts.total  合計
 * @param {(result: { received: number, change: number }) => void} opts.onDone  「完了」
 * @param {() => void} opts.onBack  レジに戻る（注文はそのまま）
 */
export function createCash({ total, onDone, onBack }) {
  let received = 0;   // お預かり。0 は「まだ何も押していない」

  const customerEl = h('section', { class: 'customer' });
  const staffEl = h('section', { class: 'staff' });
  const root = h('div', { class: 'pay-screen cash' }, [customerEl, staffEl]);
  const { main, others } = cashButtons(total);
  const notes = [main, ...others];

  function render() {
    const { ok, change, short } = settle(total, received);

    // ---------- 上半分（お客さま向け） ----------
    // まだ何も押していない → 合計。押したあと → おつり（足りなければ不足）。
    const mode = received === 0 ? 'total' : ok ? 'change' : 'short';
    const amount = mode === 'total' ? total : mode === 'change' ? change : short;
    const words = CUSTOMER[mode];

    customerEl.className = 'customer is-' + mode;
    customerEl.replaceChildren(
      h('div', { class: 'cust-label' }, [
        h('span', { class: 'cust-ja', lang: 'ja' }, [words.ja, words.note && h('small', {}, words.note)]),
        h('span', { class: 'cust-sub' }, words.sub),
      ]),
      h('div', { class: 'cust-amount' }, formatYen(amount)),
      h('div', { class: 'cust-detail', lang: 'ja' },
        mode === 'total' ? '\u00A0' : `お預かり ${formatYen(received)}　／　合計 ${formatYen(total)}`),
    );

    // ---------- 下半分（店の人向け） ----------
    staffEl.replaceChildren(
      // お札：「その金額をちょうど受け取った」。足し算にしない。
      h('div', { class: 'notes' + (others.length > 2 ? ' is-many' : '') }, notes.map((amount, i) =>
        h('button', {
          type: 'button',
          class: 'note' + (i === 0 ? ' note-main' : '') + (received === amount ? ' picked' : ''),
          onclick: () => { received = amount; render(); },
        }, formatYen(amount))
      )),
      // 小銭：足し算
      h('div', { class: 'coins' }, [
        ...COINS.map((coin) =>
          h('button', { type: 'button', class: 'coin', onclick: () => { received += coin; render(); } },
            '＋' + formatYen(coin))
        ),
        h('button', {
          type: 'button',
          class: 'coin exact' + (received === total ? ' picked' : ''),
          onclick: () => { received = total; render(); },
        }, t('exact')),
        h('button', { type: 'button', class: 'coin', disabled: received === 0, onclick: () => { received = 0; render(); } },
          t('reset')),
      ]),
      h('div', { class: 'finish' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: onBack }, t('back')),
        h('div', { class: 'received' }, [t('received'), ' ', h('strong', {}, formatYen(received))]),
        // 足りないあいだは「完了」を押せない
        // 足りないあいだは「次へ」を押せない。押すと会計を記録し、おつりと「Kiitos!」の画面へ。
        h('button', { type: 'button', class: 'done primary', disabled: !ok, onclick: () => onDone({ received, change }) },
          t('next')),
      ]),
    );
  }

  render();
  return { el: root };
}
