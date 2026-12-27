// お金の表示と計算。画面に触らない、計算だけの部品。

/** 950 → "¥950"、14050 → "¥14,050"。値段が未確認（null など）なら "¥ ―" */
export function formatYen(amount) {
  if (!Number.isFinite(amount)) return '¥ ―';
  return '¥' + Math.round(amount).toLocaleString('ja-JP');
}

/**
 * 現金の画面のお札のボタン。
 * main   いちばん大きなボタン：合計より大きいお札のうち、いちばん小さい金額。
 * others そのほか（小さい順）：
 *   - ¥1,000（合計が千円を超えていても出す。押してから小銭の「＋」で足していける）
 *   - 千円札＋500円玉でちょうど払える金額（合計1,200円なら ¥1,500）
 *   - その上のお札（¥5,000・¥10,000 の区切り）
 */
export function cashButtons(total) {
  const [main, ...bigger] = cashSuggestions(total);
  const half = Math.ceil(total / 500) * 500;   // 500円刻みで切り上げ
  const extra = [1000];
  if (half > 1000 && half > total && half % 1000 !== 0) extra.push(half);
  const others = [...new Set([...extra, ...bigger])].filter((n) => n !== main).sort((a, b) => a - b);
  return { main, others };
}

/** 小銭の足し算ボタン */
export const COINS = [500, 100, 50, 10];

/**
 * お札のボタンに出す金額の候補（小さい順）。
 * 「その金額をちょうど受け取った」という意味で、どれも合計より大きい。
 *   950円   → 1,000 / 5,000 / 10,000
 *   1,200円 → 2,000（千円札2枚）/ 5,000 / 10,000
 *   4,400円 → 5,000 / 10,000
 *   2,000円 → 5,000 / 10,000（3,000 は出さない。千円札2枚は「ちょうど」で受ける）
 * 先頭が「合計より大きい、いちばん小さい金額」で、いちばん大きなボタンにする。
 */
export function cashSuggestions(total) {
  // 千円札で払うとき：端数を千円に切り上げた金額。合計が千円ちょうどなら出さない。
  const roundedUp = Math.ceil(total / 1000) * 1000;
  // 五千円札・一万円札を1枚足して払うとき：合計より大きい、次の区切り。
  const next = (unit) => (Math.floor(total / unit) + 1) * unit;
  return [...new Set([roundedUp, next(5000), next(10000)])]
    .filter((amount) => amount > total)
    .sort((a, b) => a - b);
}

/**
 * おつりの計算。
 * @returns {{ ok: boolean, change: number, short: number }}
 *   ok: 足りている（完了を押せる）／ change: おつり ／ short: 不足している金額
 */
export function settle(total, received) {
  const diff = received - total;
  return { ok: diff >= 0, change: Math.max(diff, 0), short: Math.max(-diff, 0) };
}
