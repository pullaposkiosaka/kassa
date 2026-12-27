// 開店の準備の画面。
// その日のメニューの商品を縦に並べ、それぞれ焼いた数を「−」「＋」で入れる。キーボードは出さない。
// 下に朝の釣り銭。右下に大きな「レジを開く」。入れずに進むこともできる。

import { h } from '../dom.js';
import { t, getLang, productName } from '../i18n.js';
import { formatYen } from '../money.js';

/**
 * @param {object} opts
 * @param {Array} opts.menu
 * @param {{ baked: Record<string, number>, float: number }} opts.initial  初期値（前回の数と金額）
 * @param {(result: { baked: Record<string, number>, float: number }) => void} opts.onOpen  「レジを開く」
 * @param {() => void} opts.onSkip  「入れずに開く」
 */
export function createOpening({ menu, initial, onOpen, onSkip }) {
  const baked = Object.fromEntries(menu.map((p) => [p.id, Math.max(0, initial.baked?.[p.id] ?? 0)]));
  let float = Math.max(0, initial.float ?? 0);

  const root = h('div', { class: 'opening' });

  // 「−10」「−1」数「＋1」「＋10」のような、押して増減する部品
  function stepper({ value, steps, format, onChange }) {
    const btn = (delta) => h('button', {
      type: 'button',
      class: 'step-btn' + (Math.abs(delta) === Math.max(...steps) ? ' step-big' : ''),
      disabled: delta < 0 && value === 0,
      onclick: () => onChange(Math.max(0, value + delta)),
    }, (delta > 0 ? '＋' : '−') + Math.abs(delta).toLocaleString('ja-JP'));

    const bigFirst = [...steps].sort((a, b) => b - a);
    return h('div', { class: 'stepper' }, [
      ...bigFirst.map((s) => btn(-s)),
      h('span', { class: 'step-value' + (value === 0 ? ' is-zero' : '') }, format(value)),
      ...[...bigFirst].reverse().map((s) => btn(+s)),
    ]);
  }

  function render() {
    const lang = getLang();

    root.replaceChildren(
      // 左：商品ごとの焼いた数
      h('section', { class: 'opening-list' }, [
        h('h1', { class: 'opening-title' }, [t('openingTitle'), h('small', {}, t('bakedToday'))]),
        h('ul', { class: 'baked-rows' }, menu.map((p) =>
          h('li', { class: 'baked-row' }, [
            // 写真があれば小さく出す（なければ何も出さない）
            h('img', {
              class: 'baked-photo', src: `photos/${encodeURIComponent(p.id)}.jpg`, alt: '', draggable: 'false',
              onerror: (e) => e.target.remove(),
            }),
            h('span', { class: 'baked-names' }, [
              h('span', { class: 'baked-name' }, productName(p, lang)),
              lang !== 'ja' && h('span', { class: 'baked-sub', lang: 'ja' }, productName(p, 'ja')),
            ]),
            stepper({
              value: baked[p.id],
              steps: [1, 10],
              format: (n) => String(n),
              onChange: (n) => { baked[p.id] = n; render(); },
            }),
          ])
        )),
      ]),
      // 右：朝の釣り銭と「レジを開く」
      h('section', { class: 'opening-side' }, [
        h('div', { class: 'float-box' }, [
          h('h2', { class: 'float-title' }, t('float')),
          h('div', { class: 'float-amount' + (float === 0 ? ' is-zero' : '') }, formatYen(float)),
          h('div', { class: 'float-steps' }, [10000, 5000, 1000, 100, 50, 10].flatMap((s) => [
            h('button', { type: 'button', class: 'step-btn', disabled: float - s < 0, onclick: () => { float -= s; render(); } },
              '−' + formatYen(s)),
            h('button', { type: 'button', class: 'step-btn', onclick: () => { float += s; render(); } },
              '＋' + formatYen(s)),
          ])),
        ]),
        h('button', { type: 'button', class: 'quiet skip-btn', onclick: onSkip }, t('skipOpen')),
        h('button', {
          type: 'button',
          class: 'open-btn primary',
          // 0のままの商品は「入れていない」扱い（数えない）
          onclick: () => onOpen({
            baked: Object.fromEntries(Object.entries(baked).filter(([, n]) => n > 0)),
            float,
          }),
        }, t('openRegister')),
      ]),
    );
  }

  render();
  return { el: root, refresh: render };
}
