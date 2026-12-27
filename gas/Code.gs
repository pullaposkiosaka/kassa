/**
 * Pulla Poski kassa — シートの受け口（Google Apps Script）
 *
 * このファイルは、Pulla Poski専用のGoogleアカウントで作ったスプレッドシートの
 * 「拡張機能 → Apps Script」に貼り付けて使う。入れ方は同じフォルダの README.md。
 *
 * - 合言葉はここには書かない。シートのメニュー「Pulla Poski → 合言葉を決める」で入れる
 *   （スクリプトのプロパティに保存される。シートにもコードにも出ない）。
 * - 合言葉が合わない相手には、何も返さず、何も書かない。
 * - 同じ会計IDは二重に書かない（すでにあれば、その行を書き換える）。
 */

const TZ = 'Asia/Tokyo';

// シートの名前と、1行目の列の名前。アプリはこの名前で列を探すので、名前は変えない（順番は変えてよい）。
const SHEETS = {
  sales:    { name: '会計',       headers: ['会計ID', '日時', '販売日', '支払い', '合計', 'お預かり', 'おつり', '取り消し', '取り消した日時'] },
  items:    { name: '会計の明細', headers: ['会計ID', '商品ID', '数', '単価', '材料費'] },
  products: { name: '商品',       headers: ['商品ID', '名前fi', '名前en', '名前ja', '値段', '材料費', 'セットの中身', '販売中'] },
  days:     { name: '販売日',     headers: ['日付', 'メニュー', '利用料', '朝の釣り銭', '開店', '閉店'] },
  baked:    { name: '焼いた数',   headers: ['日付', '商品ID', '数'] },
  promos:   { name: '告知',       headers: ['日付', 'どこで', '内容', 'リンク'] },
  reservations: { name: '予約',   headers: ['予約ID', '受け取り日', '名前', '内容', 'メモ', '状態', '会計ID', '更新'] },
};

// 予約の「状態」の列に書く言葉（空のときは「予約」として扱う）
const RES_LABEL = { open: '予約', done: '受け取り済み', cancelled: '取り消し' };

const METHOD_LABEL = { cash: '現金', paypay: 'PayPay', sample: '試食・おまけ' };
const HEADER_COLOR = '#D3C2E5';
const HEADER_NOTE = 'アプリが読み書きする列です。この列の名前は変えないでください。';

// ---------- シートのメニュー ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Pulla Poski')
    .addItem('① シートを用意する', 'setup')
    .addItem('② 合言葉を決める', 'setKey')
    .addToUi();
}

/** シートのひな形を作る。何度実行してもよい（すでにあるシートや行は書き換えない）。 */
function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);

  Object.keys(SHEETS).forEach(ensureSheet);

  // 商品：最初の1回だけ入れる（2027年1月24日の商品と値段。値段が空の商品はレジで「¥ ―」になり、押せない）
  const products = ss.getSheetByName(SHEETS.products.name);
  if (products.getLastRow() === 1) {
    const rows = [
      ['korva', 'Korvapuusti', 'Cinnamon & cardamom bun', 'コルヴァプースティ', 450, '', '', true],
      ['voisilma', 'Voisilmäpulla', 'Butter-eye bun', 'ボイシルマプッラ', 300, '', '', true],
      ['millionaire', 'Miljonäärin murokeksi', "Millionaire's shortbread", 'ミリオネア', 380, '', '', true],
      ['kuukauden', 'Kuukauden pulla · Piparkakku', 'Pulla of the month · Gingerbread', '今月のプッラ（ジンジャーブレッド味）', '', '', '', true],
      // 2026年12月27日の商品。残しておき、販売中をオフにする
      ['spice_cake', '', '', 'スパイスケーキ', 300, '', '', false],
      ['piparkakku', '', '', 'ピパルカック5枚', 300, '', '', false],
    ];
    products.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    products.getRange(2, 8, 200, 1).insertCheckboxes();
    products.getRange('G1').setNote(HEADER_NOTE + '\n書き方：商品ID:数 をカンマで区切る（例 spice_cake:1, piparkakku:1）。セットでない商品は空のまま。');
  }

  // 販売日：最初の1回だけ入れる
  const days = ss.getSheetByName(SHEETS.days.name);
  if (days.getLastRow() === 1) {
    days.getRange(2, 1, 1, 3).setValues([['2027-01-24', 'korva, voisilma, millionaire, kuukauden', 7700]]);
    days.getRange('B1').setNote(HEADER_NOTE + '\n書き方：その日に出す商品IDを、レジに並べる順にカンマで区切る。');
  }

  SpreadsheetApp.getUi().alert('シートを用意しました。次に「② 合言葉を決める」を実行してください。');
}

/** シートがなければ作り、1行目に列の名前を入れる。すでにあるシートは触らない。 */
function ensureSheet(key) {
  const ss = SpreadsheetApp.getActive();
  const def = SHEETS[key];
  const sheet = ss.getSheetByName(def.name) || ss.insertSheet(def.name);
  if (sheet.getLastRow() === 0) {
    const head = sheet.getRange(1, 1, 1, def.headers.length);
    head.setValues([def.headers]).setFontWeight('bold');
    if (key !== 'promos') head.setBackground(HEADER_COLOR).setNote(HEADER_NOTE);   // 告知はまだアプリが読まない
    sheet.setFrozenRows(1);
    if (key === 'reservations') {
      sheet.getRange('A1').setNote(HEADER_NOTE + '\n手で予約を足すときは、ここは空のままにする（アプリが読むときに番号が入る）。');
      sheet.getRange('D1').setNote(HEADER_NOTE + '\n書き方：商品ID:数 をカンマで区切る（例 korva:6, millionaire:2）。');
      sheet.getRange('F1').setNote(HEADER_NOTE + '\n予約 / 受け取り済み / 取り消し のどれか。空は「予約」。');
    }
  }
  return sheet;
}

/** 合言葉を決める（スクリプトのプロパティに保存。シートには残らない） */
function setKey() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('合言葉を決める', 'タブレットの設定の画面に入れるのと同じ合言葉を入れてください（8文字以上）。', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const key = res.getResponseText().trim();
  if (key.length < 8) { ui.alert('8文字以上にしてください。保存していません。'); return; }
  PropertiesService.getScriptProperties().setProperty('KEY', key);
  ui.alert('合言葉を保存しました。');
}

// ---------- 受け口 ----------

function doGet() {
  // 合言葉なしでは何も見せない
  return ContentService.createTextOutput('Pulla Poski kassa');
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key) out = { ok: false, error: 'no-key' };
    else if (req.key !== key) out = { ok: false, error: 'bad-key' };
    else out = handle(req);
  } catch (err) {
    out = { ok: false, error: 'server', message: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(req) {
  switch (req.action) {
    case 'ping': return { ok: true };
    case 'menu': return readMenu();
    case 'sync': return writeSync(req);
    default:     return { ok: false, error: 'unknown-action' };
  }
}

// ---------- 読む：商品と販売日 ----------

function readMenu() {
  const products = readTable('products').rows
    .filter(function (r) { return String(r['商品ID']).trim() !== ''; })
    .map(function (r) {
      return {
        id: String(r['商品ID']).trim(),
        name: { fi: String(r['名前fi']).trim(), en: String(r['名前en']).trim(), ja: String(r['名前ja']).trim() },
        price: numOrNull(r['値段']),
        cost: numOrNull(r['材料費']),
        set: parseSet(r['セットの中身']),
        active: r['販売中'] === true || String(r['販売中']).toUpperCase() === 'TRUE',
      };
    });

  const saleDays = readTable('days').rows
    .filter(function (r) { return r['日付'] !== ''; })
    .map(function (r) {
      return {
        date: dateText(r['日付']),
        menu: String(r['メニュー']).split(/[,、\s]+/).filter(String),
        float: numOrNull(r['朝の釣り銭']),
      };
    });

  return { ok: true, products: products, saleDays: saleDays, reservations: readReservations() };
}

// 「spice_cake:1, piparkakku:1」→ [{ id, qty }]
function parseSet(text) {
  return String(text).split(/[,、]+/)
    .map(function (part) {
      const m = part.trim().match(/^([^:：×x*]+)[:：×x*]\s*(\d+)$/);
      return m ? { id: m[1].trim(), qty: Number(m[2]) } : null;
    })
    .filter(Boolean);
}

// ---------- 書く：会計・焼いた数・販売日 ----------

function writeSync(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const saleIds = writeSales(req.sales || []);
    const dayDates = (req.days || []).map(writeDay);
    const reservationIds = writeReservations(req.reservations || []);
    return { ok: true, saleIds: saleIds, dayDates: dayDates, reservationIds: reservationIds };
  } finally {
    lock.releaseLock();
  }
}

/** 会計を書く。同じ会計IDがあれば、その行を書き換える（取り消しの印など）。書けた会計IDを返す。 */
function writeSales(sales) {
  if (!sales.length) return [];
  const t = readTable('sales');
  const rowOf = {};
  t.rows.forEach(function (r, i) { rowOf[String(r['会計ID'])] = i + 2; });

  const newSales = [];
  sales.forEach(function (s) {
    const values = {
      '会計ID': s.id,
      '日時': timeText(s.at),
      '販売日': s.saleDate,
      '支払い': METHOD_LABEL[s.method] || s.method,
      '合計': s.total,
      'お預かり': s.received === null || s.received === undefined ? '' : s.received,
      'おつり': s.change === null || s.change === undefined ? '' : s.change,
      '取り消し': s.voided ? '取り消し' : '',
      '取り消した日時': s.voidedAt ? timeText(s.voidedAt) : '',
    };
    const row = t.headers.map(function (hd) { return hd in values ? values[hd] : ''; });
    if (rowOf[s.id]) {
      // すでにある行は、アプリの列だけ書き換える（人が足した列は触らない）
      t.headers.forEach(function (hd, c) {
        if (hd in values) t.sheet.getRange(rowOf[s.id], c + 1).setValue(values[hd]);
      });
    } else {
      newSales.push({ sale: s, row: row });
    }
  });

  if (newSales.length) {
    const start = t.sheet.getLastRow() + 1;
    t.sheet.getRange(start, 1, newSales.length, t.headers.length).setValues(newSales.map(function (n) { return n.row; }));

    // 明細は、会計がはじめて書かれるときだけ足す（中身はあとから変わらない）
    const it = readTable('items');
    const itemRows = [];
    newSales.forEach(function (n) {
      (n.sale.items || []).forEach(function (item) {
        const v = {
          '会計ID': n.sale.id, '商品ID': item.productId, '数': item.qty, '単価': item.unitPrice,
          '材料費': item.unitCost === null || item.unitCost === undefined ? '' : item.unitCost,
        };
        itemRows.push(it.headers.map(function (hd) { return hd in v ? v[hd] : ''; }));
      });
    });
    if (itemRows.length) {
      it.sheet.getRange(it.sheet.getLastRow() + 1, 1, itemRows.length, it.headers.length).setValues(itemRows);
    }
  }
  return sales.map(function (s) { return s.id; });
}

/** 販売日の行に朝の釣り銭・開店・閉店を書き、焼いた数を入れ直す。書けた日付を返す。 */
function writeDay(day) {
  const t = readTable('days');
  let row = 0;
  t.rows.forEach(function (r, i) { if (dateText(r['日付']) === day.date) row = i + 2; });
  if (!row) {
    row = t.sheet.getLastRow() + 1;
    t.sheet.getRange(row, t.headers.indexOf('日付') + 1).setValue(day.date);
  }
  const values = {
    '朝の釣り銭': day.float === null || day.float === undefined ? '' : day.float,
    '開店': day.openedAt ? timeText(day.openedAt) : '',
    '閉店': day.closedAt ? timeText(day.closedAt) : '',
  };
  t.headers.forEach(function (hd, c) {
    if (hd in values) t.sheet.getRange(row, c + 1).setValue(values[hd]);
  });

  // 焼いた数：その日の行を書き換える。入れ直して消えた商品は数を空にする
  const b = readTable('baked');
  const qtyCol = b.headers.indexOf('数') + 1;
  const baked = day.baked || {};
  const seen = {};
  b.rows.forEach(function (r, i) {
    if (dateText(r['日付']) !== day.date) return;
    const id = String(r['商品ID']);
    seen[id] = true;
    b.sheet.getRange(i + 2, qtyCol).setValue(id in baked ? baked[id] : '');
  });
  const add = Object.keys(baked).filter(function (id) { return !seen[id]; }).map(function (id) {
    const v = { '日付': day.date, '商品ID': id, '数': baked[id] };
    return b.headers.map(function (hd) { return hd in v ? v[hd] : ''; });
  });
  if (add.length) b.sheet.getRange(b.sheet.getLastRow() + 1, 1, add.length, b.headers.length).setValues(add);

  return day.date;
}

// ---------- 予約 ----------

/** 予約を読む。手で足した行（予約IDが空）には、ここで番号を入れる。 */
function readReservations() {
  ensureSheet('reservations');
  const t = readTable('reservations');
  const idCol = t.headers.indexOf('予約ID') + 1;
  const blank = [];
  t.rows.forEach(function (r, i) {
    const hasBody = r['受け取り日'] !== '' || String(r['名前']).trim() !== '' || String(r['内容']).trim() !== '';
    if (String(r['予約ID']).trim() === '' && hasBody) blank.push(i);
  });
  if (blank.length) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      blank.forEach(function (i) {
        const id = Utilities.getUuid();
        t.sheet.getRange(i + 2, idCol).setValue(id);
        t.rows[i]['予約ID'] = id;
      });
    } finally {
      lock.releaseLock();
    }
  }
  return t.rows
    .filter(function (r) { return String(r['予約ID']).trim() !== ''; })
    .map(function (r) {
      const state = String(r['状態']).trim();
      return {
        id: String(r['予約ID']).trim(),
        date: r['受け取り日'] === '' ? '' : dateText(r['受け取り日']),
        name: String(r['名前']).trim(),
        items: parseSet(r['内容']),
        memo: String(r['メモ']).trim(),
        status: state === RES_LABEL.done ? 'done' : state === RES_LABEL.cancelled ? 'cancelled' : 'open',
        saleId: String(r['会計ID']).trim() || null,
      };
    });
}

/** 予約を書く。同じ予約IDがあればその行を書き換え、なければ足す。書けた予約IDを返す。 */
function writeReservations(list) {
  if (!list.length) return [];
  ensureSheet('reservations');
  const t = readTable('reservations');
  const rowOf = {};
  t.rows.forEach(function (r, i) { rowOf[String(r['予約ID']).trim()] = i + 2; });

  const add = [];
  list.forEach(function (r) {
    const values = {
      '予約ID': r.id,
      '受け取り日': r.date || '',
      '名前': plainText(r.name),
      '内容': (r.items || []).map(function (item) { return item.id + ':' + item.qty; }).join(', '),
      'メモ': plainText(r.memo),
      '状態': RES_LABEL[r.status] || RES_LABEL.open,
      '会計ID': r.saleId || '',
      '更新': r.updatedAt ? timeText(r.updatedAt) : '',
    };
    if (rowOf[r.id]) {
      t.headers.forEach(function (hd, c) {
        if (hd in values) t.sheet.getRange(rowOf[r.id], c + 1).setValue(values[hd]);
      });
    } else {
      add.push(t.headers.map(function (hd) { return hd in values ? values[hd] : ''; }));
    }
  });
  if (add.length) t.sheet.getRange(t.sheet.getLastRow() + 1, 1, add.length, t.headers.length).setValues(add);
  return list.map(function (r) { return r.id; });
}

/** 人が打った文字を、そのまま文字として入れる（「=」などで始まっても式にしない） */
function plainText(v) {
  const s = String(v === null || v === undefined ? '' : v).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// ---------- 小さな道具 ----------

/** シートを、1行目の列の名前で読む。rows は { 列の名前: 値 } の並び（2行目から）。 */
function readTable(key) {
  const def = SHEETS[key];
  const sheet = SpreadsheetApp.getActive().getSheetByName(def.name);
  if (!sheet) throw new Error('シートがありません: ' + def.name + '（メニューの「シートを用意する」を実行してください）');
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (v) { return String(v).trim(); });
  def.headers.forEach(function (hd) {
    if (headers.indexOf(hd) < 0) throw new Error('「' + def.name + '」に列がありません: ' + hd);
  });
  const n = sheet.getLastRow() - 1;
  const data = n > 0 ? sheet.getRange(2, 1, n, lastCol).getValues() : [];
  const rows = data.map(function (line) {
    const obj = {};
    headers.forEach(function (hd, c) { if (hd) obj[hd] = line[c]; });
    return obj;
  });
  return { sheet: sheet, headers: headers, rows: rows };
}

function numOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

/** 日付のセル（日付でも文字でも）を YYYY-MM-DD にそろえる */
function dateText(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v).trim().replace(/\//g, '-');
}

/** アプリの日時（ISO形式）を、日本時間の「YYYY-MM-DD HH:mm:ss」にする */
function timeText(iso) {
  return Utilities.formatDate(new Date(iso), TZ, 'yyyy-MM-dd HH:mm:ss');
}
