// 会計の記録の形を作る。画面にも保存にも触らない、計算だけの部品。
//
// 1件の会計（シートの「会計」1行 ＋「会計の明細」数行にあたる）：
//   id        会計ID（一意。同じ会計を二重に書かないための鍵）
//   at        日時（ISO形式）
//   saleDate  販売日（日本時間の YYYY-MM-DD）
//   method    支払い：'cash' 現金 / 'paypay' PayPay / 'sample' 試食・おまけ
//   total     合計（試食・おまけは 0）
//   received  お預かり（現金のときだけ。ほかは null）
//   change    おつり（現金のときだけ。ほかは null）
//   items     明細：[{ productId, qty, unitPrice, unitCost }]（値段と材料費は「その時点の値」）
//   voided    取り消しの印 / voidedAt 取り消した日時
//   dirty     まだシートに送っていない変更がある（ステップ9で使う）

/** 日本時間での日付（YYYY-MM-DD）。端末の時刻の設定に左右されない。 */
export function saleDateOf(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);
}

/** 一意のID */
export function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * 会計の記録を作る。
 * @param {object} p
 * @param {Array<{id: string, qty: number}>} p.cart
 * @param {Array} p.menu
 * @param {'cash'|'paypay'|'sample'} p.method
 * @param {number} [p.received]  現金のお預かり
 * @param {Date} [p.now]
 * @param {string} [p.id]
 */
export function buildSale({ cart, menu, method, received = null, now = new Date(), id = newId() }) {
  const byId = new Map(menu.map((m) => [m.id, m]));
  const isSample = method === 'sample';

  const items = cart.map((line) => {
    const product = byId.get(line.id);
    if (!product) throw new Error(`メニューにない商品です: ${line.id}`);
    if (!isSample && !Number.isFinite(product.price)) throw new Error(`値段が未確認の商品です: ${line.id}`);
    return {
      productId: line.id,
      qty: line.qty,
      // 試食・おまけは ¥0 で数だけを残す（売上に入れない）。材料費はかかっているので残す。
      unitPrice: isSample ? 0 : product.price,
      unitCost: product.cost ?? null,
    };
  });

  const total = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const isCash = method === 'cash';

  return {
    id,
    at: now.toISOString(),
    saleDate: saleDateOf(now),
    method,
    total,
    received: isCash ? received : null,
    change: isCash ? received - total : null,
    items,
    voided: false,
    voidedAt: null,
    dirty: true,
  };
}

/** 取り消されていない、いちばん新しい会計（なければ null）。「直前の会計を取り消す」の対象。 */
export function latestActive(sales) {
  return sales
    .filter((s) => !s.voided)
    .reduce((latest, s) => (!latest || s.at > latest.at ? s : latest), null);
}

/** 取り消した会計を元に戻す。取り消されていなければ null。 */
export function restored(sale) {
  return sale.voided ? { ...sale, voided: false, voidedAt: null } : null;
}

/**
 * 支払い方法を変える（現金 ↔ PayPay）。試食・おまけと、同じ方法への変更は null。
 * 現金にするときは、お預かり＝合計・おつり0 とする（あとから正しい額はわからないため）。
 */
export function withMethod(sale, method) {
  const payable = ['cash', 'paypay'];
  if (!payable.includes(sale.method) || !payable.includes(method) || sale.method === method) return null;
  return method === 'cash'
    ? { ...sale, method, received: sale.total, change: 0 }
    : { ...sale, method, received: null, change: null };
}

/** 記録から、レジの注文の形 [{ id, qty }] に戻す */
export function cartOf(sale) {
  return sale.items.map((item) => ({ id: item.productId, qty: item.qty }));
}

/** 個数の合計 */
export function itemCount(sale) {
  return sale.items.reduce((sum, item) => sum + item.qty, 0);
}
