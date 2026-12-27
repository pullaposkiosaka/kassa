// 今日のまとめ（閉店の画面に出す数字）。画面にも保存にも触らない、計算だけの部品。
//
// 決まり：
// - 取り消した会計は数えない。
// - 試食・おまけは売上にもお客さまの数にも入れない。
// - お客さまの数 ＝ 現金とPayPayの会計の件数。
// - レジにあるはずの現金 ＝ 朝の釣り銭 ＋ 現金の売上。釣り銭が未入力なら、現金の売上だけ。

/**
 * @param {Array} sales          今日の会計の記録
 * @param {number|null} float    朝の釣り銭（未入力は null）
 */
export function daySummary(sales, float) {
  const active = sales.filter((s) => !s.voided);
  const sumOf = (method) => active.filter((s) => s.method === method).reduce((sum, s) => sum + s.total, 0);

  const cashSales = sumOf('cash');
  const paypaySales = sumOf('paypay');
  const floatKnown = Number.isFinite(float);

  return {
    cashSales,
    paypaySales,
    total: cashSales + paypaySales,
    customers: active.filter((s) => s.method === 'cash' || s.method === 'paypay').length,
    float: floatKnown ? float : null,
    expectedCash: (floatKnown ? float : 0) + cashSales,
  };
}
