// 「本当にしますか？」を確かめる小さな窓。

import { h } from './dom.js';

/**
 * @param {object} opts
 * @param {string} opts.title
 * @param {string} [opts.detail]
 * @param {string} opts.okLabel       する（例：取り消す）
 * @param {string} opts.cancelLabel   しない（例：やめる）
 * @returns {Promise<boolean>} 「する」を押したら true
 */
export function confirmDialog({ title, detail, okLabel, cancelLabel }) {
  return new Promise((resolve) => {
    const close = (answer) => { overlay.remove(); resolve(answer); };

    const overlay = h('div', {
      class: 'dialog-overlay',
      // 窓の外を押したら「しない」
      onclick: (e) => { if (e.target === overlay) close(false); },
    }, [
      h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true' }, [
        h('h2', { class: 'dialog-title' }, title),
        detail && h('p', { class: 'dialog-detail' }, detail),
        h('div', { class: 'dialog-buttons' }, [
          h('button', { type: 'button', class: 'dialog-cancel', onclick: () => close(false) }, cancelLabel),
          h('button', { type: 'button', class: 'dialog-ok primary', onclick: () => close(true) }, okLabel),
        ]),
      ]),
    ]);

    document.body.append(overlay);
  });
}
