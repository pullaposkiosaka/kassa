// 在庫（残りの数）の計算。画面にも保存にも触らない、計算だけの部品。
//
// 決まり：
// - 残り ＝ 焼いた数 −（今日の会計で出た数 ＋ いま注文に入っている数）。試食・おまけも数える。
// - 取り消した会計は数えない。
// - 焼いた数を入れていない商品は数えない（残りは null。売り切れも出さない）。
// - セット商品は、売ると中身の商品を減らす。セットの残りは、中身から作れる数。

/** 「あと◯」を出しはじめる数 */
export const LOW_STOCK = 5;

/** 注文や明細の行 [{ id, qty }] を、実際に減る商品ごとの数にまとめる（セットは中身に開く） */
export function usage(lines, menu) {
  const byId = new Map(menu.map((p) => [p.id, p]));
  const used = new Map();
  const add = (id, qty) => used.set(id, (used.get(id) ?? 0) + qty);
  for (const line of lines) {
    const product = byId.get(line.id);
    if (product?.set?.length) {
      for (const part of product.set) add(part.id, part.qty * line.qty);
    } else {
      add(line.id, line.qty);
    }
  }
  return used;
}

/** 会計の記録から、取り消されていない明細の行を取り出す */
export function soldLines(sales) {
  return sales
    .filter((sale) => !sale.voided)
    .flatMap((sale) => sale.items.map((item) => ({ id: item.productId, qty: item.qty })));
}

/**
 * 商品ごとの「あと何個、注文に足せるか」。数えない商品は null。
 * @param {Array} menu
 * @param {Record<string, number>} baked  焼いた数（入れた商品だけ）
 * @param {Array} sales                   今日の会計の記録
 * @param {Array<{id: string, qty: number}>} [cart]  いまの注文
 * @returns {Record<string, number|null>}
 */
export function availability(menu, baked, sales, cart = []) {
  const used = usage([...soldLines(sales), ...cart], menu);
  const left = (id) => {
    const n = baked?.[id];
    return Number.isFinite(n) && n > 0 ? n - (used.get(id) ?? 0) : null;
  };

  const out = {};
  for (const product of menu) {
    if (product.set?.length) {
      const makeable = product.set
        .map((part) => {
          const n = left(part.id);
          return n === null ? null : Math.floor(n / part.qty);
        })
        .filter((n) => n !== null);
      out[product.id] = makeable.length ? Math.min(...makeable) : null;
    } else {
      out[product.id] = left(product.id);
    }
  }
  return out;
}

/** 表示の種類：'none' 何も出さない / 'low' 「あと◯」 / 'out' 売り切れ */
export function stockState(available) {
  if (available === null || available === undefined) return 'none';
  if (available <= 0) return 'out';
  return available <= LOW_STOCK ? 'low' : 'none';
}
