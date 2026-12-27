// 閉店の画面。3つだけを大きく出す：
//   ① レジにあるはずの現金（朝の釣り銭＋現金の売上）
//   ② 送信の状態（未送信があれば「送信」ボタン）
//   ③ 今日の売上の合計とお客さまの数
// 商品ごとの数字は出さない（まとめの画面の役目）。

import { h } from '../dom.js';
import { t } from '../i18n.js';
import { formatYen } from '../money.js';

/**
 * @param {object} opts
 * @param {() => { summary: object, unsent: number, closedTime: string|null }} opts.getState
 *        いまの数字。closedTime は閉店した時刻（まだなら null）
 * @param {() => void} opts.onClose      「閉店する」
 * @param {() => void} opts.onBack       「レジに戻る」
 * @param {(() => void)|null} opts.onSend 「送信」。まだ使えないあいだは null
 */
export function createClosing({ getState, onClose, onBack, onSend }) {
  const root = h('div', { class: 'closing' });

  function render() {
    const { summary, unsent, sending, closedTime } = getState();
    const floatText = summary.float === null ? `― (${t('notEntered')})` : formatYen(summary.float);

    root.replaceChildren(
      h('div', { class: 'closing-cards' }, [
        // ① レジにあるはずの現金
        h('section', { class: 'closing-card' }, [
          h('h2', { class: 'closing-label' }, t('expectedCash')),
          h('div', { class: 'closing-big' }, formatYen(summary.expectedCash)),
          h('p', { class: 'closing-note' }, `${t('float')} ${floatText}　＋　${t('cashSales')} ${formatYen(summary.cashSales)}`),
        ]),
        // ② 送信の状態
        h('section', { class: 'closing-card' + (unsent > 0 ? ' is-waiting' : ' is-ok') }, [
          h('h2', { class: 'closing-label' }, t('sendStatus')),
          h('div', { class: 'closing-mid' }, unsent > 0 ? t('unsentN').replace('{n}', unsent) : '✓ ' + t('allSent')),
          unsent > 0 && h('button', { type: 'button', class: 'send-btn', disabled: !onSend || sending, onclick: () => onSend?.() },
            sending ? t('sending') : t('send')),
        ]),
        // ③ 今日の売上とお客さまの数
        h('section', { class: 'closing-card' }, [
          h('h2', { class: 'closing-label' }, t('todaySales')),
          h('div', { class: 'closing-big' }, formatYen(summary.total)),
          h('p', { class: 'closing-note' }, t('customers').replace('{n}', summary.customers)),
          h('p', { class: 'closing-note' }, `${t('cash')} ${formatYen(summary.cashSales)}　·　PayPay ${formatYen(summary.paypaySales)}`),
        ]),
      ]),
      h('div', { class: 'closing-actions' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: onBack }, t('backToRegister')),
        h('button', { type: 'button', class: 'close-day primary', disabled: closedTime !== null, onclick: onClose },
          closedTime === null ? t('closeDay') : t('closedAt').replace('{time}', closedTime)),
      ]),
    );
  }

  render();
  return { el: root, refresh: render };
}
