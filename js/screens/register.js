// レジの画面（販売中）。
// 左の3分の2：商品のボタン（2列）。右の3分の1：注文の中身・合計・支払いのボタン。

import { h } from '../dom.js';
import { t, getLang, productName } from '../i18n.js';
import { addItem, changeQty, cartTotal } from '../cart.js';
import { formatYen } from '../money.js';
import { hasPrice } from '../menu.js';
import { stockState } from '../stock.js';

// 写真があるかどうかの覚え書き（商品ID → true / false）。写真は photos/商品ID.jpg。
const photoKnown = new Map();

function photoUrl(id) {
  return `photos/${encodeURIComponent(id)}.jpg`;
}

/**
 * @param {object} opts
 * @param {Array} opts.menu           その日のメニュー（商品の並び）
 * @param {(method: 'cash'|'paypay'|'sample', cart: Array, total: number) => void} opts.onPay
 *        'sample' は試食・おまけ（合計は0）
 * @param {() => void} opts.onUndoLast  「直前の会計を取り消す」
 * @param {(cart: Array) => Record<string, number|null>} [opts.stockFor]
 *        いまの注文を入れたうえで、商品ごとに「あと何個足せるか」。数えない商品は null。
 */
export function createRegister({ menu, onPay, onUndoLast, stockFor = () => ({}), onTap, onNoteClear }) {
  let cart = [];
  let note = null;   // 予約の会計のあいだ出す札（例：「予約：◯◯さん」）
  let canUndo = false;   // 取り消せる会計が今日あるか

  const tilesEl = h('div', { class: 'tiles' });
  const orderEl = h('aside', { class: 'order' });
  const root = h('div', { class: 'register' }, [tilesEl, orderEl]);

  // ---------- 商品のボタン ----------
  function renderTiles(stock) {
    const lang = getLang();
    tilesEl.replaceChildren(...menu.map((p) => {
      const hasPhoto = photoKnown.get(p.id) === true;
      if (!photoKnown.has(p.id)) checkPhoto(p.id);

      // 値段が未確認の商品は「¥ ―」と出し、押せない
      const sellable = hasPrice(p);
      // 残りの数：ふだんは出さない。5個以下で「あと3」、0で「売り切れ」（位置は動かさない）
      const left = stock[p.id];
      const state = sellable ? stockState(left) : 'none';

      return h('button', {
        type: 'button',
        class: 'tile' + (hasPhoto ? ' has-photo' : '') + (sellable ? '' : ' no-price') + (state === 'out' ? ' sold-out' : ''),
        'data-id': p.id,
        disabled: !sellable || state === 'out',
        onclick: () => add(p.id),
      }, [
        hasPhoto && h('img', { class: 'tile-photo', src: photoUrl(p.id), alt: '', draggable: 'false' }),
        h('span', { class: 'tile-caption' }, [
          h('span', { class: 'tile-names' }, [
            h('span', { class: 'tile-name' }, productName(p, lang)),
            // 選んだ言語が日本語でないときだけ、日本語を小さく添える
            lang !== 'ja' && h('span', { class: 'tile-sub', lang: 'ja' }, productName(p, 'ja')),
          ]),
          h('span', { class: 'tile-price' }, formatYen(p.price)),
        ]),
        state === 'low' && h('span', { class: 'tile-left' }, t('left').replace('{n}', left)),
        state === 'out' && h('span', { class: 'tile-soldout' }, t('soldOut')),
      ]);
    }));
  }

  // 写真が読めたら、そのボタンを写真つきに描き直す。読めなければ名前だけのまま。
  function checkPhoto(id) {
    photoKnown.set(id, false);
    const img = new Image();
    img.onload = () => { photoKnown.set(id, true); render(); };
    img.src = photoUrl(id);
  }

  // ---------- 注文の欄 ----------
  function renderOrder(stock, flashId) {
    const lang = getLang();
    const total = cartTotal(cart, menu);
    const empty = cart.length === 0;
    const byId = new Map(menu.map((p) => [p.id, p]));

    const lines = empty
      ? [h('li', { class: 'order-empty' }, t('emptyOrder'))]
      : cart.map((line) => {
          const p = byId.get(line.id);
          const noMore = stockState(stock[line.id]) === 'out';   // もう足せない
          return h('li', { class: 'order-line' + (line.id === flashId ? ' flash' : ''), 'data-id': line.id }, [
            h('span', { class: 'line-name' }, productName(p, lang)),
            h('button', { type: 'button', class: 'qty-btn', 'aria-label': '−', onclick: () => change(line.id, -1) }, '−'),
            h('span', { class: 'line-qty' }, line.qty),
            h('button', { type: 'button', class: 'qty-btn', 'aria-label': '+', disabled: noMore, onclick: () => change(line.id, +1) }, '＋'),
            h('span', { class: 'line-sum' }, formatYen(p.price * line.qty)),
          ]);
        });

    orderEl.replaceChildren(
      h('div', { class: 'order-tools' }, [
        h('button', { type: 'button', class: 'quiet', disabled: empty, onclick: clear }, t('clear')),
        h('button', { type: 'button', class: 'quiet', disabled: !canUndo, onclick: () => onUndoLast?.() }, t('undoLast')),
      ]),
      // 予約から入れた注文のあいだ、だれの予約かを出す
      note && h('div', { class: 'order-note' }, note),
      h('ul', { class: 'order-lines' }, lines),
      // 試食・おまけ：現金・PayPayの代わりに押す小さなボタン。¥0で数だけを記録する
      h('div', { class: 'order-extra' }, [
        h('button', { type: 'button', class: 'sample-btn', disabled: empty, onclick: () => onPay('sample', cart, 0) },
          t('sample')),
      ]),
      h('div', { class: 'order-total' }, [
        h('span', { class: 'total-label' }, [t('total'), h('small', {}, t('taxIncl'))]),
        h('span', { class: 'total-amount' }, formatYen(total)),
      ]),
      h('div', { class: 'pay-buttons' }, [
        h('button', { type: 'button', class: 'pay primary', disabled: empty, onclick: () => onPay('cash', cart, total) }, t('cash')),
        h('button', { type: 'button', class: 'pay', disabled: empty, onclick: () => onPay('paypay', cart, total) }, t('paypay')),
      ]),
    );

    // 光った行が見えるところまで送る（行が多いとき）
    if (flashId) orderEl.querySelector('.order-line.flash')?.scrollIntoView({ block: 'nearest' });
  }

  // 注文が変わるたびに、商品のボタン（残りの数）と注文の欄の両方を描き直す
  function render(flashId) {
    const stock = stockFor(cart);
    renderTiles(stock);
    renderOrder(stock, flashId);
  }

  // ---------- 操作 ----------
  // 足せるのは、値段があり、売り切れていない商品だけ
  function canAdd(id) {
    const product = menu.find((p) => p.id === id);
    return !!product && hasPrice(product) && stockState(stockFor(cart)[id]) !== 'out';
  }
  function add(id) {
    if (!canAdd(id)) return;
    cart = addItem(cart, id);
    onTap?.();
    render(id);
  }
  function change(id, delta) {
    if (delta > 0 && !canAdd(id)) return;
    cart = changeQty(cart, id, delta);
    render(id);
  }
  function clear() {
    cart = [];
    if (note) { note = null; onNoteClear?.(); }   // 予約の会計をやめた
    render();
  }

  render();

  return {
    el: root,
    /** 言語・在庫・記録が変わったときに、いまの注文のまま描き直す */
    refresh: () => render(),
    clear,
    isEmpty: () => cart.length === 0,
    /** 予約の札を出す／消す（null で消す。消すだけで、知らせは呼ばない） */
    setNote(text) { note = text; render(); },
    /** 取り消した会計の中身を、注文に戻す */
    setCart(next) { cart = next.filter((line) => menu.some((p) => p.id === line.id && hasPrice(p))); render(); },
    /** メニューを入れ替える（シートから取り直したとき）。なくなった商品は注文から外す */
    setMenu(next) {
      menu = next;
      cart = cart.filter((line) => menu.some((p) => p.id === line.id && hasPrice(p)));
      render();
    },
    /** 「直前の会計を取り消す」を押せるかどうか */
    setCanUndo(value) { if (canUndo !== value) { canUndo = value; render(); } },
  };
}
