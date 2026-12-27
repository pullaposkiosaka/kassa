// 会計が終わったあとの「Kiitos!」の画面。お客さまに見せる。
//
// おつりがあるとき（現金）：おつりを大きく出し、その横に「Kiitos!」。
//   おつりを渡し終えたら、店の人が「次へ」を押して空のレジに戻る（自動では閉じない）。
// おつりがないとき（PayPay・ちょうど）：「Kiitos!」だけ。2秒で自動で閉じる。触れればすぐ閉じる。
// どちらも、隅に小さく「取り消す」。

import { h } from '../dom.js';
import { t } from '../i18n.js';
import { formatYen } from '../money.js';

// 長いと感じたら 1000 に縮める（試しの会計で判断）
export const THANKS_MS = 2000;

/**
 * @param {object} opts
 * @param {() => void} opts.onClose  ふつうに閉じたあと（空のレジに戻す）
 * @param {() => void} [opts.onUndo] 「取り消す」を押したとき（onClose は呼ばれない）
 * @param {{ change: number, received: number, total: number }} [opts.cash]
 *        現金でおつりがあるとき。渡すと、おつりの表示つきになる
 */
export function showThanks({ onClose, onUndo, cash }) {
  const withChange = !!cash && cash.change > 0;
  let closed = false;
  let timer = null;
  function close(callback) {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    el.remove();
    callback?.();
  }

  const kiitos = [
    h('img', { class: 'thanks-bird', src: 'img/uso-bird.png', alt: '', draggable: 'false' }),
    h('h1', { class: 'thanks-title', lang: 'fi' }, 'Kiitos!'),
    h('p', { class: 'thanks-sub' }, 'ありがとうございました · Thank you'),
  ];
  const undoBtn = onUndo && h('button', {
    type: 'button',
    class: 'thanks-undo quiet',
    onclick: (e) => { e.stopPropagation(); close(onUndo); },
  }, t('undo'));

  const el = withChange
    ? h('div', { class: 'thanks has-change', role: 'status' }, [
        h('div', { class: 'thanks-change' }, [
          h('div', { class: 'cust-label' }, [
            h('span', { class: 'cust-ja', lang: 'ja' }, 'おつり'),
            h('span', { class: 'cust-sub' }, 'Change · Vaihtoraha'),
          ]),
          h('div', { class: 'cust-amount' }, formatYen(cash.change)),
          h('div', { class: 'cust-detail', lang: 'ja' }, `お預かり ${formatYen(cash.received)}　／　合計 ${formatYen(cash.total)}`),
        ]),
        h('div', { class: 'thanks-kiitos' }, kiitos),
        undoBtn,
        h('button', { type: 'button', class: 'thanks-next done primary', onclick: () => close(onClose) }, t('next')),
      ])
    : h('div', { class: 'thanks', role: 'status', onclick: () => close(onClose) }, [...kiitos, undoBtn]);

  document.body.append(el);
  if (!withChange) timer = setTimeout(() => close(onClose), THANKS_MS);
  return { close: () => close(onClose) };
}
