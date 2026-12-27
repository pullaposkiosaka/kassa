// 計算だけの部品のテスト。ブラウザで tests/ を開くと実行される。

import { addItem, changeQty, cartTotal, cartCount } from '../js/cart.js';
import { formatYen, cashSuggestions, cashButtons, settle } from '../js/money.js';
import { MENU, hasPrice } from '../js/menu.js';
import { buildSale, saleDateOf, newId, latestActive, cartOf, itemCount, restored, withMethod } from '../js/sales.js';
import { availability, stockState } from '../js/stock.js';
import { daySummary } from '../js/summary.js';
import { pickMenu, normalizeProducts } from '../js/menu.js';
import { validUrl } from '../js/api.js';

const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, message: e.message }); }
}
function equal(actual, expected) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error(`期待 ${b} / 実際 ${a}`);
}

const products = [
  { id: 'A', price: 400 },
  { id: 'B', price: 350 },
];

// ---------- 注文 ----------
test('商品を押すと1個加わる', () => {
  equal(addItem([], 'A'), [{ id: 'A', qty: 1 }]);
});
test('同じ商品をもう一度押すと数が増える（行は増えない）', () => {
  equal(addItem(addItem([], 'A'), 'A'), [{ id: 'A', qty: 2 }]);
});
test('押した順に並ぶ', () => {
  equal(addItem(addItem([], 'B'), 'A'), [{ id: 'B', qty: 1 }, { id: 'A', qty: 1 }]);
});
test('−で0になった行は消える', () => {
  equal(changeQty([{ id: 'A', qty: 1 }], 'A', -1), []);
});
test('ない商品を−しても何も起きない', () => {
  equal(changeQty([{ id: 'A', qty: 1 }], 'B', -1), [{ id: 'A', qty: 1 }]);
});
test('元の注文は書き換えない', () => {
  const cart = [{ id: 'A', qty: 1 }];
  addItem(cart, 'A');
  equal(cart, [{ id: 'A', qty: 1 }]);
});
test('合計：400×2 + 350×1 = 1,150', () => {
  equal(cartTotal([{ id: 'A', qty: 2 }, { id: 'B', qty: 1 }], products), 1150);
});
test('空の注文の合計は0', () => {
  equal(cartTotal([], products), 0);
});
test('個数の合計', () => {
  equal(cartCount([{ id: 'A', qty: 2 }, { id: 'B', qty: 1 }]), 3);
});

// ---------- お金の表示 ----------
test('¥950', () => equal(formatYen(950), '¥950'));
test('¥14,050', () => equal(formatYen(14050), '¥14,050'));
test('¥0', () => equal(formatYen(0), '¥0'));
test('値段が未確認（null）は「¥ ―」', () => equal(formatYen(null), '¥ ―'));
test('値段が未確認（空）は「¥ ―」', () => equal(formatYen(undefined), '¥ ―'));

// ---------- メニュー（仕様書 4-10） ----------
test('メニューは表の4商品だけ', () =>
  equal(MENU.map((p) => p.id), ['korva', 'voisilma', 'millionaire', 'kuukauden']));
test('値段は表のとおり（今月のプッラは未確認）', () =>
  equal(MENU.map((p) => p.price), [450, 300, 380, null]));
test('値段のある商品だけ売ることができる', () =>
  equal(MENU.map(hasPrice), [true, true, true, false]));
test('セットは売らない', () => equal(MENU.every((p) => p.set.length === 0), true));

// ---------- お札の候補 ----------
test('950円 → 1,000 / 5,000 / 10,000', () => equal(cashSuggestions(950), [1000, 5000, 10000]));
test('1,200円 → 2,000 / 5,000 / 10,000', () => equal(cashSuggestions(1200), [2000, 5000, 10000]));
test('4,400円 → 5,000 / 10,000', () => equal(cashSuggestions(4400), [5000, 10000]));
test('ちょうど1,000円 → 5,000 / 10,000（2,000は出さない）', () => equal(cashSuggestions(1000), [5000, 10000]));
test('ちょうど2,000円 → 5,000 / 10,000（3,000は出さない）', () => equal(cashSuggestions(2000), [5000, 10000]));
test('ちょうど5,000円 → 10,000 だけ', () => equal(cashSuggestions(5000), [10000]));
test('6,200円 → 7,000 / 10,000', () => equal(cashSuggestions(6200), [7000, 10000]));
test('5,400円 → 6,000 / 10,000', () => equal(cashSuggestions(5400), [6000, 10000]));
test('9,500円 → 10,000 だけ', () => equal(cashSuggestions(9500), [10000]));
test('12,000円 → 15,000 / 20,000', () => equal(cashSuggestions(12000), [15000, 20000]));
test('12,400円 → 13,000 / 15,000 / 20,000', () => equal(cashSuggestions(12400), [13000, 15000, 20000]));

// ---------- おつり ----------
test('950円に1,000円 → おつり50', () => equal(settle(950, 1000), { ok: true, change: 50, short: 0 }));
test('ちょうど → おつり0で完了できる', () => equal(settle(950, 950), { ok: true, change: 0, short: 0 }));
test('950円に900円 → 不足50で完了できない', () => equal(settle(950, 900), { ok: false, change: 0, short: 50 }));
test('まだ何も受け取っていない → 完了できない', () => equal(settle(950, 0), { ok: false, change: 0, short: 950 }));

// ---------- 会計の記録 ----------
const menuForSale = [
  { id: 'A', price: 450, cost: 120 },
  { id: 'B', price: 300, cost: null },
  { id: 'N', price: null, cost: null },
];
const at = new Date('2027-01-24T03:30:00Z');   // 日本時間 12:30

test('現金の会計：合計・お預かり・おつり・明細（その時点の値段と材料費）', () => {
  const s = buildSale({ cart: [{ id: 'A', qty: 2 }, { id: 'B', qty: 1 }], menu: menuForSale, method: 'cash', received: 2000, now: at, id: 'x' });
  equal(s, {
    id: 'x', at: '2027-01-24T03:30:00.000Z', saleDate: '2027-01-24', method: 'cash',
    total: 1200, received: 2000, change: 800,
    items: [
      { productId: 'A', qty: 2, unitPrice: 450, unitCost: 120 },
      { productId: 'B', qty: 1, unitPrice: 300, unitCost: null },
    ],
    voided: false, voidedAt: null, dirty: true,
  });
});
test('PayPayの会計：お預かりとおつりは空', () => {
  const s = buildSale({ cart: [{ id: 'A', qty: 1 }], menu: menuForSale, method: 'paypay', now: at });
  equal([s.total, s.received, s.change], [450, null, null]);
});
test('試食・おまけ：¥0で数だけ残す（材料費は残す）', () => {
  const s = buildSale({ cart: [{ id: 'A', qty: 3 }], menu: menuForSale, method: 'sample', now: at });
  equal([s.total, s.items], [0, [{ productId: 'A', qty: 3, unitPrice: 0, unitCost: 120 }]]);
});
test('値段が未確認の商品は会計にできない', () => {
  let threw = false;
  try { buildSale({ cart: [{ id: 'N', qty: 1 }], menu: menuForSale, method: 'cash', received: 0, now: at }); }
  catch { threw = true; }
  equal(threw, true);
});
test('会計IDは毎回ちがう', () => equal(newId() === newId(), false));
test('販売日は日本時間：UTCの前日15時 → 日本の当日0時', () =>
  equal(saleDateOf(new Date('2027-01-23T15:00:00Z')), '2027-01-24'));
test('販売日は日本時間：UTCの14:59 → 日本の23:59（同じ日）', () =>
  equal(saleDateOf(new Date('2027-01-24T14:59:00Z')), '2027-01-24'));
test('直前の会計：取り消し済みを飛ばして、いちばん新しいもの', () => {
  const list = [
    { id: 'a', at: '2027-01-24T03:00:00.000Z', voided: false },
    { id: 'b', at: '2027-01-24T03:10:00.000Z', voided: false },
    { id: 'c', at: '2027-01-24T03:20:00.000Z', voided: true },
  ];
  equal(latestActive(list).id, 'b');
});
test('直前の会計：1件もなければ null', () => equal(latestActive([]), null));
test('記録から注文に戻す', () =>
  equal(cartOf({ items: [{ productId: 'A', qty: 2, unitPrice: 450, unitCost: null }] }), [{ id: 'A', qty: 2 }]));
test('記録の個数の合計', () => equal(itemCount({ items: [{ qty: 2 }, { qty: 1 }] }), 3));

// ---------- 在庫 ----------
const stockMenu = [
  { id: 'cake', price: 300, set: [] },
  { id: 'pipar', price: 300, set: [] },
  { id: 'bun', price: 450, set: [] },
  { id: 'set', price: 550, set: [{ id: 'cake', qty: 1 }, { id: 'pipar', qty: 2 }] },
];
const sold = (items, voided = false) => ({ voided, items: items.map(([productId, qty]) => ({ productId, qty })) });

test('残り＝焼いた数−売れた数', () =>
  equal(availability(stockMenu, { bun: 10 }, [sold([['bun', 3]])]).bun, 7));
test('取り消した会計は数えない', () =>
  equal(availability(stockMenu, { bun: 10 }, [sold([['bun', 3]], true)]).bun, 10));
test('いまの注文に入っている数も引く', () =>
  equal(availability(stockMenu, { bun: 10 }, [sold([['bun', 3]])], [{ id: 'bun', qty: 2 }]).bun, 5));
test('焼いた数を入れていない商品は数えない', () =>
  equal(availability(stockMenu, { bun: 10 }, [sold([['cake', 3]])]).cake, null));
test('焼いた数が0の商品も数えない', () =>
  equal(availability(stockMenu, { bun: 0 }, []).bun, null));
test('セットを売ると中身が減る', () => {
  const a = availability(stockMenu, { cake: 5, pipar: 10 }, [sold([['set', 2]])]);
  equal([a.cake, a.pipar], [3, 6]);
});
test('セットの残りは、中身から作れる数（少ないほうで決まる）', () =>
  equal(availability(stockMenu, { cake: 5, pipar: 6 }, []).set, 3));
test('中身が単品で売れるとセットの残りも減る', () =>
  equal(availability(stockMenu, { cake: 5, pipar: 6 }, [sold([['pipar', 3]])]).set, 1));
test('中身を1つも数えていないセットは数えない', () =>
  equal(availability(stockMenu, { bun: 10 }, []).set, null));
test('中身の片方だけ数えているセットは、数えているほうで決まる', () =>
  equal(availability(stockMenu, { cake: 2 }, []).set, 2));
test('表示：6個以上は何も出さない', () => equal(stockState(6), 'none'));
test('表示：5個以下は「あと◯」', () => equal([stockState(5), stockState(1)], ['low', 'low']));
test('表示：0個は売り切れ', () => equal(stockState(0), 'out'));
test('表示：数えない商品は何も出さない', () => equal(stockState(null), 'none'));

// ---------- 今日のまとめ（閉店） ----------
const daySales = [
  { method: 'cash', total: 900, voided: false },
  { method: 'cash', total: 450, voided: false },
  { method: 'paypay', total: 750, voided: false },
  { method: 'cash', total: 5000, voided: true },     // 取り消し
  { method: 'sample', total: 0, voided: false },     // 試食・おまけ
];
test('まとめ：売上・内訳・お客さまの数・あるはずの現金', () =>
  equal(daySummary(daySales, 10000), {
    cashSales: 1350, paypaySales: 750, total: 2100, customers: 3, float: 10000, expectedCash: 11350,
  }));
test('まとめ：釣り銭が未入力なら、あるはずの現金は現金の売上だけ', () => {
  const s = daySummary(daySales, null);
  equal([s.float, s.expectedCash], [null, 1350]);
});
test('まとめ：会計が1件もない日', () =>
  equal(daySummary([], 8000), {
    cashSales: 0, paypaySales: 0, total: 0, customers: 0, float: 8000, expectedCash: 8000,
  }));

// ---------- シートのメニュー ----------
const sheetProducts = [
  { id: 'a', name: { ja: 'あ', fi: 'A', en: 'A' }, price: 450, cost: null, set: [], active: true },
  { id: 'b', name: { ja: 'い', fi: '', en: '' }, price: null, cost: 80, set: [], active: true },
  { id: 'c', name: { ja: 'う' }, price: 300, cost: null, set: [], active: false },
  { id: 'd', name: { ja: 'え' }, price: 550, cost: null, set: [{ id: 'a', qty: 1 }, { id: 'zz', qty: 2 }], active: true },
];
const sheetDays = [
  { date: '2027-02-21', menu: ['a'], float: null },
  { date: '2027-01-24', menu: ['b', 'a', 'c', 'nai'], float: null },
];
const ids = (r) => r.menu.map((p) => p.id);

test('販売日：その日のメニューを、シートに書いた順で（販売中でない・ない商品は出さない）', () => {
  const r = pickMenu(sheetProducts, sheetDays, '2027-01-24');
  equal([ids(r), r.saleDay, r.isSaleDay], [['b', 'a'], '2027-01-24', true]);
});
test('販売日でない日：次の販売日のメニュー', () => {
  const r = pickMenu(sheetProducts, sheetDays, '2027-01-10');
  equal([ids(r), r.saleDay, r.isSaleDay], [['b', 'a'], '2027-01-24', false]);
});
test('次の販売日がない：販売中の商品すべて', () => {
  const r = pickMenu(sheetProducts, sheetDays, '2027-03-01');
  equal([ids(r), r.saleDay, r.isSaleDay], [['a', 'b', 'd'], null, false]);
});
test('値段が空の商品は「未確認」のまま（押せない）', () =>
  equal(hasPrice(pickMenu(sheetProducts, [], '2027-01-24').menu[1]), false));
test('セットの中身は、ある商品だけ', () =>
  equal(normalizeProducts(sheetProducts)[3].set, [{ id: 'a', qty: 1 }]));
test('おかしな値段は入れない', () =>
  equal(normalizeProducts([{ id: 'x', price: '450', active: true }, { id: 'y', price: -5, active: true }]).map((p) => p.price), [null, null]));
test('IDのない行・同じIDの2行目は捨てる', () =>
  equal(normalizeProducts([{ id: '' }, { id: 'x', price: 1 }, { id: 'x', price: 2 }, null]).map((p) => p.price), [1]));
test('送信先のURLは Apps Script のウェブアプリだけ', () =>
  equal([
    validUrl('https://script.google.com/macros/s/AKfy_cb-12/exec'),
    validUrl('http://script.google.com/macros/s/AKfy/exec'),
    validUrl('https://example.com/macros/s/AKfy/exec'),
    validUrl('https://script.google.com/macros/s/AKfy/dev'),
    validUrl(''),
  ], [true, false, false, false, false]));

// ---------- 現金の画面のお札のボタン ----------
const buttons = (total) => { const b = cashButtons(total); return [b.main, ...b.others]; };
test('お札：1,200円 → 大きく¥2,000、ほかに ¥1,000・¥1,500・¥5,000・¥10,000', () =>
  equal(buttons(1200), [2000, 1000, 1500, 5000, 10000]));
test('お札：千円未満はこれまでどおり（450円 → ¥1,000・¥5,000・¥10,000）', () =>
  equal(buttons(450), [1000, 5000, 10000]));
test('お札：1,700円は ¥2,000 が500円刻みと同じなので足さない', () =>
  equal(buttons(1700), [2000, 1000, 5000, 10000]));
test('お札：ちょうど2,000円 → 大きく¥5,000、ほかに ¥1,000・¥10,000', () =>
  equal(buttons(2000), [5000, 1000, 10000]));
test('お札：3,300円 → ¥3,500 も出す', () =>
  equal(buttons(3300), [4000, 1000, 3500, 5000, 10000]));

// ---------- 履歴からの変更 ----------
const cashSale = { id: 'x', method: 'cash', total: 750, received: 1000, change: 250, voided: false, voidedAt: null };
test('現金 → PayPay：お預かりとおつりを空にする', () => {
  const s = withMethod(cashSale, 'paypay');
  equal([s.method, s.total, s.received, s.change], ['paypay', 750, null, null]);
});
test('PayPay → 現金：お預かり＝合計、おつり0', () => {
  const s = withMethod({ ...cashSale, method: 'paypay', received: null, change: null }, 'cash');
  equal([s.method, s.total, s.received, s.change], ['cash', 750, 750, 0]);
});
test('同じ支払い方法・試食おまけは変えない', () =>
  equal([withMethod(cashSale, 'cash'), withMethod({ ...cashSale, method: 'sample' }, 'cash'), withMethod(cashSale, 'sample')], [null, null, null]));
test('元に戻す：取り消しの印を外す', () => {
  const s = restored({ ...cashSale, voided: true, voidedAt: '2027-01-24T02:00:00.000Z' });
  equal([s.voided, s.voidedAt, s.total], [false, null, 750]);
});
test('取り消していない会計は元に戻さない', () => equal(restored(cashSale), null));

// ---------- 予約 ----------
{
  const { mergeReservations, normalizeReservations, sortReservations, reservationTotal, unsellableItems } = await import('../js/reservations.js');
  const res = (id, more = {}) => ({ id, date: '2027-01-24', name: id, items: [{ id: 'korva', qty: 2 }], memo: '', status: 'open', saleId: null, updatedAt: null, dirty: false, ...more });

  test('予約：シートの予約をそのまま取る', () =>
    equal(mergeReservations([], [res('a'), res('b')]).map((r) => r.id), ['a', 'b']));
  test('予約：端末でまだ送っていない直しは、端末のほうを残す', () =>
    equal(mergeReservations([res('a', { name: '端末', dirty: true })], [res('a', { name: 'シート' })])[0].name, '端末'));
  test('予約：送り済みなら、シートのほうを取る', () =>
    equal(mergeReservations([res('a', { name: '端末' })], [res('a', { name: 'シート' })])[0].name, 'シート'));
  test('予約：シートで消された予約は外す（送り済みのとき）', () =>
    equal(mergeReservations([res('a'), res('b')], [res('a')]).map((r) => r.id), ['a']));
  test('予約：端末で足したばかりの予約は残す', () =>
    equal(mergeReservations([res('new', { dirty: true })], [res('a')]).map((r) => r.id), ['a', 'new']));
  test('予約：おかしな値はそろえる', () => {
    const [r] = normalizeReservations([{ id: ' x ', date: '1/24', name: 5, items: [{ id: 'korva', qty: 0 }, { id: 'korva', qty: 3 }, null], status: '？' }]);
    equal([r.id, r.date, r.name, r.items, r.status, r.dirty], ['x', '', '5', [{ id: 'korva', qty: 3 }], 'open', false]);
  });
  test('予約：IDのない行は取らない', () => equal(normalizeReservations([{ name: 'a' }, null]).length, 0));
  test('予約：受け取り日の早い順、日付なしは最後', () =>
    equal(sortReservations([res('c', { date: '' }), res('b', { date: '2027-02-01' }), res('a', { date: '2027-01-24' })]).map((r) => r.id), ['a', 'b', 'c']));
  test('予約：合計は値段のわかる商品だけ足す', () =>
    equal(reservationTotal(res('a', { items: [{ id: 'korva', qty: 2 }, { id: 'kuukauden', qty: 1 }, { id: 'ない', qty: 1 }] }), MENU), 900));
  test('予約：今日のレジで売れない商品を見つける', () =>
    equal(unsellableItems(res('a', { items: [{ id: 'korva', qty: 2 }, { id: 'kuukauden', qty: 1 }, { id: 'ない', qty: 1 }] }), MENU).map((i) => i.id), ['kuukauden', 'ない']));
}

// ---------- 結果を出す ----------
const failed = results.filter((r) => !r.ok).length;
document.getElementById('summary').textContent =
  failed === 0 ? `すべて合格（${results.length}件）` : `不合格 ${failed}件 / 全${results.length}件`;
document.getElementById('summary').className = failed === 0 ? 'ok' : 'ng';
document.getElementById('list').replaceChildren(...results.map((r) => {
  const li = document.createElement('li');
  li.className = r.ok ? 'ok' : 'ng';
  li.textContent = (r.ok ? '○ ' : '× ') + r.name + (r.ok ? '' : ` — ${r.message}`);
  return li;
}));
