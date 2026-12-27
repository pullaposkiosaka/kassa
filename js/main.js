// Pulla Poski kassa — 起動と画面の切り替え

import { h } from './dom.js';
import { LANGS, getLang, setLang, t } from './i18n.js';
import { getMenu, pickMenu, normalizeProducts } from './menu.js';
import { formatYen } from './money.js';
import { buildSale, saleDateOf, latestActive, cartOf, itemCount, restored, withMethod } from './sales.js';
import { createHistory } from './screens/history.js';
import { createReservations } from './screens/reservations.js';
import { loadReservations, saveReservation, applyRemoteReservations, unsellableItems } from './reservations.js';
import { productName } from './i18n.js';
import {
  addSale, voidSale, updateSale, listSales, allSales, deleteSalesWhere,
  askToKeepData, kvGet, kvSet, kvDeleteWhere,
} from './db.js';
import { availability } from './stock.js';
import { daySummary } from './summary.js';
import { callApi, validUrl } from './api.js';
import { setSound, setVoice, tap, chime, sayThanks, voiceSource, prepareVoice } from './sound.js';
import { createSync, countPending } from './sync.js';
import { registerOffline, offlineState, keepScreenOn, screenLockState } from './offline.js';
import { createOpening } from './screens/opening.js';
import { createClosing } from './screens/closing.js';
import { createSettings } from './screens/settings.js';
import { createRegister } from './screens/register.js';
import { createCash } from './screens/cash.js';
import { createBill } from './screens/bill.js';
import { showThanks } from './screens/thanks.js';
import { showBand, hideBand } from './band.js';
import { confirmDialog } from './dialog.js';

const screen = document.getElementById('screen');
const topLeft = document.getElementById('topbar-left');
const topRight = document.getElementById('topbar-right');

const FLAG = { ja: 'img/flag-jp.svg', en: 'img/flag-gb.svg', fi: 'img/flag-fi.svg' };

let menu = getMenu();   // レジに出す商品。シートから取れるまでは、アプリに入っているもの
let remote = null;      // シートから取った商品と販売日 { products, saleDays, fetchedAt }
let isSaleDay = true;   // 今日が販売日か（シートの販売日がわかるまでは、毎日を販売日として扱う）
// 設定（端末の中に保存。送信先のURLと合言葉はここにだけ置き、コードには書かない）
let settings = { url: '', key: '', practice: false, sound: false };

let unsent = 0;      // まだシートに送っていない件数（会計＋その日の焼いた数・釣り銭）
let sending = false; // シートへ送っている途中
let saving = false;  // 記録の途中（二度押しで同じ会計を2件にしない）
let day = null;      // 今日の販売日の覚え書き { date, baked, float, openedAt, closedAt, dirty }
let todaySales = []; // 今日の会計（在庫の計算に使う）

let opening = null;   // 開店の準備の画面を出しているあいだだけ入る
let closing = null;   // 閉店の画面を出しているあいだだけ入る
let settingsScreen = null;   // 設定の画面を出しているあいだだけ入る
let history = null;   // 履歴の画面を出しているあいだだけ入る
let resScreen = null; // 予約の画面を出しているあいだだけ入る
let reservations = []; // 予約（端末の中にあるもの）
let activeRes = null; // いまレジで会計している予約のID（予約から注文に入れたあいだだけ）

const clockOf = (iso) => new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
  .format(new Date(iso));

// ---------- 上の段 ----------
function renderTopbar() {
  // 左：国旗（言語の切り替え）
  topLeft.replaceChildren(...LANGS.map((lang) =>
    h('button', {
      type: 'button',
      class: 'flag' + (lang === getLang() ? ' selected' : ''),
      'aria-label': t('langName', lang),
      'aria-pressed': String(lang === getLang()),
      onclick: () => setLang(lang),
    }, h('img', { src: FLAG[lang], alt: '', draggable: 'false' }))
  ));

  // 右：未送信の件数、「履歴」「閉店」
  topRight.replaceChildren(
    h('span', { class: 'unsent' + (unsent > 0 ? ' has-unsent' : ''), id: 'unsent' }, `${t('unsent')} ${unsent}`),
    h('button', { type: 'button', class: 'quiet', id: 'show-history', onclick: () => showHistory() }, t('history')),
    h('button', { type: 'button', class: 'quiet', id: 'close-shop', onclick: showClosing }, t('closeShop')),
  );

  // 練習モードのあいだは、どの画面でも隅に札を出す（本番で入れたままにしないため）
  if (settings.practice) document.body.dataset.practice = t('practice');
  else delete document.body.dataset.practice;
}

// 記録が変わるたびに呼ぶ：未送信の件数と、「直前の会計を取り消す」を押せるかどうか
async function refreshStatus() {
  try {
    const [count, today] = await Promise.all([countPending(), listSales(saleDateOf())]);
    unsent = count;
    // 練習の会計と本番の会計は混ぜない
    todaySales = today.filter((s) => !!s.practice === settings.practice);
    register.setCanUndo(latestActive(todaySales) !== null);
    register.refresh();   // 残りの数を描き直す
    closing?.refresh();
  } catch (e) {
    console.error(e);
  }
  renderTopbar();
}

// ---------- シートへの送信 ----------
// 会計のたびに少し待って送る。送れなかった分は、電波が戻ったときなどに自動で送り直す。
const sync = createSync({
  getSettings: () => settings,
  onChange: (state) => {
    sending = state.sending;
    if (sending) closing?.refresh(); else refreshStatus();
  },
});

// 閉店の画面の「送信」：結果を帯で知らせる
async function sendNow() {
  const result = await sync.syncNow();
  await refreshStatus();
  if (result.ok && unsent === 0) showBand(t('allSent'));
  else showBand(result.ok ? t('unsentN').replace('{n}', unsent) : apiErrorText(result.error), { ms: 8000, alert: true });
}

// ---------- 画面の切り替え ----------
function leaveScreens() {
  document.body.classList.remove('pay-mode');
  opening = null;
  closing = null;
  settingsScreen = null;
  history = null;
  resScreen = null;
}

function showRegister() {
  leaveScreens();
  screen.replaceChildren(register.el);
}

// 支払いの画面のあいだは、上の段（国旗・閉店）を隠して金額を大きく見せる
function showPayScreen(el) {
  document.body.classList.add('pay-mode');
  hideBand();   // 前の会計の帯を、お客さまに見せる画面に重ねない
  screen.replaceChildren(el);
}

// ---------- メニュー（シートから） ----------

// シートから取ったものがあれば、それでレジのメニューを決める。なければアプリに入っているもの。
function applyMenu() {
  if (!remote?.products?.length) return;
  const picked = pickMenu(remote.products, remote.saleDays, saleDateOf());
  if (!picked.menu.length) return;   // 販売中の商品が1つもないシートでは、いまのメニューのまま
  isSaleDay = picked.isSaleDay;
  menu = picked.menu;
  register.setMenu(menu);
}

// シートから商品と販売日を取り、端末に覚える（次に電波がなくても同じメニューで開ける）
async function fetchMenu(conn = settings) {
  const data = await callApi(conn, 'menu');
  remote = { products: data.products ?? [], saleDays: data.saleDays ?? [], fetchedAt: new Date().toISOString() };
  await kvSet('remoteMenu', remote);
  await takeReservations(data);
  applyMenu();
  return remote;
}

const API_ERROR_TEXT = {
  'not-set': 'errNotSet', 'bad-url': 'errUrl', offline: 'errOffline',
  'bad-key': 'errKey', 'no-key': 'errNoKey', server: 'errServer',
};
const apiErrorText = (e) => t(API_ERROR_TEXT[e?.code] ?? 'errServer');

// ---------- 設定 ----------
async function saveSettings(changes) {
  settings = { ...settings, ...changes };
  setSound(settings.sound);
  setVoice(settings.voice);
  await kvSet('settings', settings);
}

async function showSettings() {
  const counts = async () => {
    const all = await allSales();
    return { practiceCount: all.filter((s) => s.practice).length, totalCount: all.length, unsentReal: all.filter((s) => s.dirty && !s.practice).length };
  };
  let count = await counts();
  const offline = await offlineState();
  const recount = async () => { count = await counts(); await refreshStatus(); };

  leaveScreens();
  settingsScreen = createSettings({
    getState: () => ({
      url: settings.url,
      key: settings.key,
      practice: settings.practice,
      sound: settings.sound,
      voice: !!settings.voice,
      voiceSource: voiceSource(),
      menuTime: remote?.fetchedAt ? clockOf(remote.fetchedAt) : null,
      closed: !!day?.closedAt,
      offline,
      screenLock: screenLockState(),
      practiceCount: count.practiceCount,
      totalCount: count.totalCount,
      resCount: reservations.filter((r) => r.status === 'open').length,
    }),
    onSave: async ({ url, key }) => {
      if (!url || !key) return t('errNotSet');
      if (!validUrl(url)) return t('errUrl');
      await saveSettings({ url, key });
      return t('saved');
    },
    // 試す・取り直すは、いま打ってある値で行う（保存はしない）
    onTest: async (conn) => {
      try { await callApi(conn, 'ping'); return t('connOk'); } catch (e) { return apiErrorText(e); }
    },
    onFetchMenu: async (conn) => {
      try {
        const r = await fetchMenu(conn);
        return t('menuLoaded').replace('{p}', r.products.length).replace('{d}', r.saleDays.length);
      } catch (e) {
        return apiErrorText(e);
      }
    },
    onToggle: async (name, value) => {
      await saveSettings({ [name]: value });
      if (name === 'practice') {
        // 練習と本番で、焼いた数・釣り銭・会計を分ける
        register.clear();
        day = (await kvGet(dayKey(saleDateOf())).catch(() => null)) ?? null;
        await recount();
      }
    },
    onTrySound: () => chime({ force: true }),
    onTryVoice: async () => { await prepareVoice(); sayThanks({ force: true }); },
    onOpening: showOpening,
    onReservations: showReservations,
    onReopen: async () => {
      await saveDay({ closedAt: null, askedAfterClose: false });
      showBand(t('reopened'));
    },
    onClearPractice: async () => {
      const yes = await confirmDialog({ title: t('askClearPractice'), okLabel: t('delete'), cancelLabel: t('keep') });
      if (!yes) return;
      await deleteSalesWhere((s) => !!s.practice);
      await kvDeleteWhere((key) => key.startsWith('practice-day:'));
      if (settings.practice) day = null;
      await recount();
      showBand(t('deleted'));
    },
    onClearAll: async () => {
      const yes = await confirmDialog({
        title: t('askClearAll'),
        detail: count.unsentReal > 0 ? t('unsentWarn').replace('{n}', count.unsentReal) : undefined,
        okLabel: t('delete'),
        cancelLabel: t('keep'),
      });
      if (!yes) return;
      // 消すのは会計と、その日の覚え書き（焼いた数・釣り銭）。設定とメニューは残す
      await deleteSalesWhere(() => true);
      await kvDeleteWhere((key) => key.startsWith('day:') || key.startsWith('practice-day:') || key === 'lastOpening');
      day = null;
      register.clear();
      await recount();
      showBand(t('deleted'));
    },
    onBack: showRegister,
  });
  screen.replaceChildren(settingsScreen.el);
}

// ---------- 開店の準備 ----------
// 練習モードの覚え書きは、本番とは別の名前で持つ
const dayKey = (date) => `${settings.practice ? 'practice-day' : 'day'}:${date}`;

// 開店の準備の画面を出す。初期値は、今日すでに入れた値 → 前回の値 → 0 の順。
async function showOpening() {
  const last = (await kvGet('lastOpening').catch(() => null)) ?? { baked: {}, float: 0 };
  const initial = day && (Object.keys(day.baked).length > 0 || day.float !== null)
    ? { baked: day.baked, float: day.float ?? last.float }
    : last;

  leaveScreens();
  opening = createOpening({
    menu,
    initial,
    onOpen: ({ baked, float }) => openShop({ baked, float }, { remember: !settings.practice }),
    // 入れずに開く：何も数えない。あとから設定の画面で入れ直せる
    onSkip: () => openShop({ baked: day?.baked ?? {}, float: day?.float ?? null }, { remember: false }),
  });
  screen.replaceChildren(opening.el);
}

async function openShop({ baked, float }, { remember }) {
  try {
    await saveDay({ baked, float });
    if (remember) await kvSet('lastOpening', { baked, float });   // 次回の初期値
  } catch (e) {
    console.error(e);
    showBand(t('saveFailed'), { ms: 15000, alert: true });
  }
  showRegister();
  register.refresh();
}

// 今日の覚え書きを書き換えて保存する（まだなければ作る）
async function saveDay(changes) {
  const date = saleDateOf();
  day = {
    date, baked: {}, float: null, openedAt: new Date().toISOString(), closedAt: null,
    ...day,
    ...changes,
    dirty: true,   // まだシートに送っていない
  };
  await kvSet(dayKey(date), day);
  sync.kick();
}

// ---------- 閉店 ----------
async function showClosing() {
  await refreshStatus();
  leaveScreens();
  closing = createClosing({
    getState: () => ({
      summary: daySummary(todaySales, day?.float ?? null),
      unsent,
      sending,
      closedTime: day?.closedAt ? clockOf(day.closedAt) : null,
    }),
    onClose: closeDay,
    onBack: showRegister,
    onSend: sendNow,
  });
  screen.replaceChildren(closing.el);
}

// 「閉店する」：その日の会計を締める（閉店の時刻を残す）
async function closeDay() {
  try {
    await saveDay({ closedAt: new Date().toISOString(), askedAfterClose: false });
    showBand(t('closedMsg'));
  } catch (e) {
    console.error(e);
    showBand(t('saveFailed'), { ms: 15000, alert: true });
  }
  closing?.refresh();
}

// 締めたあとに会計しようとしたら、1回だけ確かめる
async function okToSell() {
  if (!day?.closedAt || day.askedAfterClose) return true;
  const yes = await confirmDialog({
    title: t('askAfterClose'),
    okLabel: t('continue'),
    cancelLabel: t('keep'),
  });
  if (yes) await saveDay({ askedAfterClose: true }).catch((e) => console.error(e));
  return yes;
}

// ---------- 履歴 ----------
// 会計の一覧。取り消す／元に戻す、支払い方法を変える、ができる。どれも1回確かめる。
async function showHistory(date = saleDateOf()) {
  const today = saleDateOf();
  let state = { dates: [today], date, sales: [], products: [] };

  const load = async (nextDate = state.date) => {
    const mine = (await allSales()).filter((s) => !!s.practice === settings.practice);
    state = {
      dates: [...new Set([...mine.map((s) => s.saleDate), today])].sort(),
      date: nextDate,
      sales: mine.filter((s) => s.saleDate === nextDate).sort((a, b) => (a.at < b.at ? -1 : 1)),
      // なくなった商品の名前も出せるように、シートの商品すべてを渡す
      products: [...(remote?.products ?? []), ...menu],
    };
    history?.refresh();
  };

  const line = (sale) => `${clockOf(sale.at)}　${sale.method === 'sample' ? '' : `${t(sale.method)}　`}${describe(sale)}`;
  const apply = async (work, doneText) => {
    try {
      if (await work()) showBand(doneText);
    } catch (e) {
      console.error(e);
      showBand(t('saveFailed'), { ms: 15000, alert: true });
    }
    await refreshStatus();
    await load();
    sync.kick();
  };

  await load();
  leaveScreens();
  history = createHistory({
    getState: () => state,
    onDate: (next) => load(next),
    onVoid: async (sale) => {
      const yes = await confirmDialog({ title: t('askVoid'), detail: line(sale), okLabel: t('undo'), cancelLabel: t('keep') });
      if (yes) apply(async () => { const v = await voidSale(sale.id); if (v) await reopenReservationOf(sale); return v; }, `${t('undone')}　${describe(sale)}`);
    },
    onRestore: async (sale) => {
      const yes = await confirmDialog({ title: t('askRestore'), detail: line(sale), okLabel: t('restore'), cancelLabel: t('keep') });
      if (yes) apply(() => updateSale(sale.id, restored), `${t('restoredMsg')}　${describe(sale)}`);
    },
    onMethod: async (sale, method) => {
      const yes = await confirmDialog({
        title: t('askMethod'),
        detail: `${line(sale)}　→　${t(method)}`,
        okLabel: t('change'),
        cancelLabel: t('keep'),
      });
      if (yes) apply(() => updateSale(sale.id, (s) => withMethod(s, method)), `${t('changed')}　${t(method)} ${formatYen(sale.total)}`);
    },
    onBack: showRegister,
  });
  screen.replaceChildren(history.el);
}

// ---------- 予約 ----------
// シートの「予約」を端末にも持ち、設定の画面から開く。「会計へ」で中身をレジの注文に入れる。

// シートの返事に予約が入っていれば、端末の中の予約と合わせる（古い受け口の返事には入っていない）
async function takeReservations(data) {
  if (!Array.isArray(data?.reservations)) return false;
  try {
    reservations = await applyRemoteReservations(data.reservations);
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

const resNote = (res) => `${t('reservations')}：${res.name || '―'}`;

// 名前と値段を引くための商品：今日のメニュー ＋ シートの商品（同じIDは今日のメニューを使う）
function knownProducts() {
  const seen = new Set();
  return [...menu, ...normalizeProducts(remote?.products ?? [])].filter((p) => !seen.has(p.id) && seen.add(p.id));
}

async function showReservations() {
  let note = '';
  let busy = false;

  const refetch = async () => {
    if (!settings.url || !settings.key) { note = t('resLocalOnly'); resScreen?.refresh(); return; }
    busy = true; note = t('working'); resScreen?.refresh();
    try {
      const data = await callApi(settings, 'menu');
      note = (await takeReservations(data))
        ? t('resFetched').replace('{time}', clockOf(new Date().toISOString()))
        : t('resOldSheet');
    } catch {
      note = t('resOffline');
    }
    busy = false;
    resScreen?.refresh();
  };

  reservations = await loadReservations().catch(() => reservations);
  leaveScreens();
  resScreen = createReservations({
    getState: () => ({ list: reservations, products: knownProducts(), today: saleDateOf(), note, busy }),
    onPay: payReservation,
    onSave: async (res) => {
      try {
        await saveReservation(res);
        reservations = await loadReservations();
        showBand(t('saved'));
      } catch (e) {
        console.error(e);
        showBand(t('saveFailed'), { ms: 15000, alert: true });
      }
      resScreen?.refresh();
      refreshStatus();
      sync.kick();
    },
    onRefetch: refetch,
    onBack: showRegister,
  });
  screen.replaceChildren(resScreen.el);
  refetch();
}

// 予約の中身をレジの注文に入れる。レジで数を直してから、いつものとおり会計する。
async function payReservation(res) {
  const missing = unsellableItems(res, menu);
  if (missing.length) {
    const all = knownProducts();
    const names = missing.map((item) => {
      const p = all.find((x) => x.id === item.id);
      return `${p ? productName(p) : item.id} ×${item.qty}`;
    }).join('、');
    if (missing.length === res.items.length) {
      showBand(`${t('resNotToday')}　${names}`, { ms: 8000, alert: true });
      return;
    }
    const yes = await confirmDialog({ title: t('resNotToday'), detail: names, okLabel: t('payRest'), cancelLabel: t('keep') });
    if (!yes) return;
  }
  register.setCart(res.items.map((item) => ({ id: item.id, qty: item.qty })));
  activeRes = res.id;
  register.setNote(resNote(res));
  showRegister();
}

// 予約の会計が済んだ：予約を「受け取り済み」にして、会計IDを残す（練習の会計では変えない）
async function settleReservation(sale) {
  if (!activeRes || settings.practice) return;
  try {
    const res = (await loadReservations()).find((r) => r.id === activeRes);
    if (res) await saveReservation({ ...res, status: 'done', saleId: sale.id });
    reservations = await loadReservations();
  } catch (e) {
    console.error(e);
  }
}

// 取り消した会計が予約の会計だったら、その予約を「受け取り前」に戻す。戻した予約を返す。
async function reopenReservationOf(sale) {
  try {
    const res = (await loadReservations()).find((r) => r.saleId === sale.id && r.status === 'done');
    if (!res) return null;
    const next = await saveReservation({ ...res, status: 'open', saleId: null });
    reservations = await loadReservations();
    return next;
  } catch (e) {
    console.error(e);
    return null;
  }
}

// ---------- 記録と取り消し ----------

// 会計を端末の中に記録する。記録できなかったら null（赤い帯で知らせる）。
async function record(method, cart, received = null) {
  if (saving) return null;
  saving = true;
  try {
    const built = buildSale({ cart, menu, method, received });
    // 練習の会計には印を付ける（売上に入れず、シートにも送らない）
    const sale = await addSale(settings.practice ? { ...built, practice: true } : built);
    refreshStatus();
    sync.kick();
    return sale;
  } catch (e) {
    console.error(e);
    showBand(t('saveFailed'), { ms: 15000, alert: true });
    return null;
  } finally {
    saving = false;
  }
}

// 帯や確認の窓に出す、会計のひとこと（例：「¥950」「試食・おまけ ×2」）
function describe(sale) {
  return sale.method === 'sample' ? `${t('sample')} ×${itemCount(sale)}` : formatYen(sale.total);
}

// 会計を取り消す（消さずに印を付ける）。restoreCart なら、中身を注文に戻して打ち直せるようにする。
async function undo(sale, { restoreCart }) {
  try {
    const voided = await voidSale(sale.id);
    if (!voided) return;   // すでに取り消し済み
    const res = await reopenReservationOf(sale);   // 予約の会計だったら、予約を「受け取り前」に戻す
    if (restoreCart && register.isEmpty()) {
      register.setCart(cartOf(sale));
      if (res) { activeRes = res.id; register.setNote(resNote(res)); }
    }
    showRegister();
    showBand(`${t('undone')}　${describe(sale)}`);
  } catch (e) {
    console.error(e);
    showBand(t('saveFailed'), { ms: 15000, alert: true });
  }
  refreshStatus();
  sync.kick();
}

// 現金・PayPayの会計が済んだ：記録 →「Kiitos!」→ 空のレジに戻り、5秒だけ帯から取り消せる
async function finishSale(method, cart, received = null) {
  const sale = await record(method, cart, received);
  if (!sale) return;
  await settleReservation(sale);   // 予約の会計なら、予約を「受け取り済み」にする
  chime();                       // 会計の音
  sayThanks({ delayMs: 700 });   // 「Kiitos paljon! Tervetuloa uudelleen!」
  showThanks({
    // 現金でおつりがあるときは、おつりも一緒に見せる（「次へ」を押すまで消えない）
    cash: method === 'cash' ? { change: sale.change, received: sale.received, total: sale.total } : undefined,
    onClose: () => {
      register.clear();
      showRegister();
      showBand(`${t('recorded')}　${describe(sale)}`, {
        actionLabel: t('undo'),
        onAction: () => undo(sale, { restoreCart: true }),
      });
    },
    // 「Kiitos!」の隅の「取り消す」：注文は残っているので、そのままレジに戻る
    onUndo: () => undo(sale, { restoreCart: false }),
  });
}

// 試食・おまけ：お客さまの会計ではないので「Kiitos!」は出さず、帯で知らせて空のレジに戻る
async function finishSample(cart) {
  const sale = await record('sample', cart);
  if (!sale) return;
  register.clear();
  showBand(describe(sale), {
    actionLabel: t('undo'),
    onAction: () => undo(sale, { restoreCart: true }),
  });
}

// レジの「直前の会計を取り消す」：いつでも押せるので、中身を見せて1回確かめる
async function undoLast() {
  const sale = latestActive(todaySales);
  if (!sale) return refreshStatus();
  const methodLabel = sale.method === 'sample' ? '' : `${t(sale.method)}　`;
  const yes = await confirmDialog({
    title: t('askUndoLast'),
    detail: `${clockOf(sale.at)}　${methodLabel}${describe(sale)}`,
    okLabel: t('undo'),
    cancelLabel: t('keep'),
  });
  if (yes) undo(sale, { restoreCart: false });
}

// ---------- レジ ----------
const register = createRegister({
  menu,
  onPay: async (method, cart, total) => {
    if (!(await okToSell())) return;
    // 流れ：選ぶ → 請求の画面（お客さまに見せる）→ 受け取った金額（現金だけ）→ おつりと「Kiitos!」
    const showBill = () => showPayScreen(createBill({
      cart, menu, total, method,
      onNext: method === 'cash' ? showCash : () => finishSale('paypay', cart),
      onBack: showRegister,
    }).el);
    const showCash = () => showPayScreen(createCash({
      total,
      onDone: ({ received }) => finishSale('cash', cart, received),
      onBack: showBill,   // 戻ると請求の画面
    }).el);

    if (method === 'cash' || method === 'paypay') {
      showBill();
    } else if (method === 'sample') {
      finishSample(cart);
    }
  },
  onUndoLast: undoLast,
  // 残りの数：焼いた数 −（今日の会計 ＋ いまの注文）
  stockFor: (cart) => availability(menu, day?.baked ?? {}, todaySales, cart),
  onNoteClear: () => { activeRes = null; },   // 注文をクリアしたら、予約の会計もやめる
  onTap: () => {},   // 押したときの音は、下でボタン全体にまとめて付けている
});

// 入力の音：押せるボタンを押したとき（設定でオンのときだけ鳴る）
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest?.('button:not(:disabled)')) tap();
}, true);

// ロゴの長押しで、設定の画面へ（支払いの途中は開かない）
function onLongPress(el, fn, ms = 700) {
  let timer = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointerdown', () => { cancel(); timer = setTimeout(() => { timer = null; fn(); }, ms); });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(type, cancel);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
onLongPress(document.getElementById('logo'), () => {
  if (!document.body.classList.contains('pay-mode')) showSettings();
});

// ---------- 起動 ----------
async function start() {
  renderTopbar();
  askToKeepData();
  registerOffline();   // 電波がなくても開けるように、アプリのファイルを端末にしまう
  keepScreenOn();      // 開いているあいだ、画面を消さない
  try {
    settings = { ...settings, ...((await kvGet('settings')) ?? {}) };
    setSound(settings.sound);
    setVoice(settings.voice);
    remote = (await kvGet('remoteMenu')) ?? null;
    applyMenu();   // 前に取ったメニューがあれば、電波がなくてもそれで開く
    day = (await kvGet(dayKey(saleDateOf()))) ?? null;
    reservations = await loadReservations();
  } catch (e) {
    console.error(e);
  }
  await refreshStatus();

  // 販売日で、まだ開店の準備をしていなければ、最初にその画面を出す
  if (!day && (isSaleDay || settings.practice)) showOpening(); else showRegister();

  // 前に送れなかった分があれば送る
  sync.retryIfPending();

  // つながっていれば、シートのメニューを取り直す（レジを触りはじめていたら入れ替えない）
  if (settings.url && settings.key) {
    callApi(settings, 'menu').then(async (data) => {
      remote = { products: data.products ?? [], saleDays: data.saleDays ?? [], fetchedAt: new Date().toISOString() };
      await kvSet('remoteMenu', remote);
      await takeReservations(data);
      if (!register.isEmpty() || document.body.classList.contains('pay-mode')) return;
      applyMenu();
      opening?.refresh();
      settingsScreen?.refresh();
    }).catch((e) => console.info('メニューを取れませんでした:', e?.code ?? e));
  }
}
start();

window.addEventListener('langchange', () => {
  renderTopbar();
  register.refresh();
  opening?.refresh();
  closing?.refresh();
  settingsScreen?.refresh();
  history?.refresh();
});
