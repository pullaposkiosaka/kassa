// 画面の上に数秒だけ出す、お知らせの帯。
// 例：「記録しました ¥950 · 取り消す」「試食・おまけ ×2 · 取り消す」

import { h } from './dom.js';

let current = null;

/**
 * @param {string} text
 * @param {object} [opts]
 * @param {number} [opts.ms=5000]        出しておく時間
 * @param {string} [opts.actionLabel]    帯の中のボタン（例：取り消す）
 * @param {() => void} [opts.onAction]
 * @param {boolean} [opts.alert]         うまくいかなかった知らせ（赤い帯）
 */
export function showBand(text, { ms = 5000, actionLabel, onAction, alert = false } = {}) {
  hideBand();

  const el = h('div', { class: 'notice-band' + (alert ? ' is-alert' : ''), role: alert ? 'alert' : 'status' }, [
    h('span', { class: 'notice-text' }, text),
    actionLabel && h('button', {
      type: 'button',
      class: 'notice-action',
      onclick: () => { hideBand(); onAction?.(); },
    }, actionLabel),
  ]);

  document.body.append(el);
  current = { el, timer: setTimeout(hideBand, ms) };
}

export function hideBand() {
  if (!current) return;
  clearTimeout(current.timer);
  current.el.remove();
  current = null;
}
