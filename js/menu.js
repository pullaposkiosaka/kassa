// メニュー（その日に出す商品）。
// 2027年1月24日の商品と値段（仕様書 4-10。店が決めたもの・すべて税込）。
// ここにない商品・値段は入れない。仮の値段も入れない。
// ステップ8で、シートから取得したメニューに置き換える（形はシートの「商品」と同じ）。
//
// price が null の商品は「値段が未確認」。ボタンに「¥ ―」と出し、押せない。
// cost（1個あたりの材料費）はまだ決まっていないので null。

export const MENU = [
  {
    id: 'korva',
    name: { ja: 'コルヴァプースティ', fi: 'Korvapuusti', en: 'Cinnamon & cardamom bun' },
    price: 450, cost: null, set: [], active: true,
  },
  {
    id: 'voisilma',
    // 英語名・フィンランド語名は仮（店の確認待ち）
    name: { ja: 'ボイシルマプッラ', fi: 'Voisilmäpulla', en: 'Butter-eye bun' },
    price: 300, cost: null, set: [], active: true,
  },
  {
    id: 'millionaire',
    // 英語名・フィンランド語名は仮（店の確認待ち）
    name: { ja: 'ミリオネア', fi: 'Miljonäärin murokeksi', en: "Millionaire's shortbread" },
    price: 380, cost: null, set: [], active: true,
  },
  {
    id: 'kuukauden',
    name: {
      ja: '今月のプッラ（ジンジャーブレッド味）',
      fi: 'Kuukauden pulla · Piparkakku',
      en: 'Pulla of the month · Gingerbread',
    },
    // 値段は未確認（大きさが決まってから）
    price: null, cost: null, set: [], active: true,
  },
];

export function getMenu() {
  return MENU.filter((p) => p.active);
}

/** シートから来た商品を、アプリの形にそろえる（おかしな値は「未確認」や空にする） */
export function normalizeProducts(products) {
  const list = (Array.isArray(products) ? products : [])
    .filter((p) => p && typeof p.id === 'string' && p.id.trim() !== '')
    .map((p) => ({
      id: p.id.trim(),
      name: {
        ja: String(p.name?.ja ?? '').trim(),
        fi: String(p.name?.fi ?? '').trim(),
        en: String(p.name?.en ?? '').trim(),
      },
      price: Number.isFinite(p.price) && p.price >= 0 ? p.price : null,
      cost: Number.isFinite(p.cost) && p.cost >= 0 ? p.cost : null,
      set: Array.isArray(p.set) ? p.set.filter((s) => s && typeof s.id === 'string' && s.qty > 0) : [],
      active: p.active === true,
    }));
  const ids = new Set(list.map((p) => p.id));
  // セットの中身は、ある商品だけ。同じIDが2回あれば先のものを使う
  const seen = new Set();
  return list
    .filter((p) => !seen.has(p.id) && seen.add(p.id))
    .map((p) => ({ ...p, set: p.set.filter((s) => ids.has(s.id) && s.id !== p.id) }));
}

/**
 * その日にレジに出すメニューを決める。
 * - 今日が販売日なら、その日のメニュー（シートに書いた順）。
 * - 今日が販売日でなければ、次の販売日のメニュー（前もって試せるように）。
 * - 販売日がない・メニューが空なら、販売中の商品すべて。
 * - 販売中でない商品は出さない。
 * @returns {{ menu: Array, saleDay: string|null, isSaleDay: boolean }}
 */
export function pickMenu(products, saleDays, today) {
  const all = normalizeProducts(products);
  const days = (Array.isArray(saleDays) ? saleDays : [])
    .filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const day = days.find((d) => d.date === today) ?? days.find((d) => d.date > today) ?? null;

  const byId = new Map(all.map((p) => [p.id, p]));
  const listed = (day?.menu ?? []).map((id) => byId.get(id)).filter((p) => p?.active);
  const menu = listed.length ? [...new Set(listed)] : all.filter((p) => p.active);

  return { menu, saleDay: day?.date ?? null, isSaleDay: day?.date === today };
}

/** 値段が決まっていて、売ることができる商品か */
export function hasPrice(product) {
  return Number.isFinite(product.price);
}
