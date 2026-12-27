// 注文の中身の計算。画面に触らない、計算だけの部品。
// 注文は [{ id, qty }] の並び。押した順に並ぶ。元の並びは書き換えず、新しい並びを返す。

export function addItem(cart, id) {
  return changeQty(cart, id, +1);
}

/** 数を増減する。0以下になった行は消える。 */
export function changeQty(cart, id, delta) {
  const found = cart.some((line) => line.id === id);
  const next = found
    ? cart.map((line) => (line.id === id ? { ...line, qty: line.qty + delta } : line))
    : delta > 0 ? [...cart, { id, qty: delta }] : cart;
  return next.filter((line) => line.qty > 0);
}

export function cartTotal(cart, products) {
  const priceOf = new Map(products.map((p) => [p.id, p.price]));
  return cart.reduce((sum, line) => sum + (priceOf.get(line.id) ?? 0) * line.qty, 0);
}

export function cartCount(cart) {
  return cart.reduce((sum, line) => sum + line.qty, 0);
}
