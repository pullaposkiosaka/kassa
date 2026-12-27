// 3か国語の文言と、言語の切り替え。選んだ言語は端末に覚えておく。

export const LANGS = ['fi', 'ja', 'en'];
const STORAGE_KEY = 'kassa.lang';
const DEFAULT_LANG = 'fi';

const TEXT = {
  clear:      { ja: 'クリア',               en: 'Clear',          fi: 'Tyhjennä' },
  undoLast:   { ja: '直前の会計を取り消す', en: 'Undo last sale', fi: 'Peru edellinen myynti' },
  total:      { ja: '合計',                 en: 'Total',          fi: 'Yhteensä' },
  taxIncl:    { ja: '税込',                 en: 'tax incl.',      fi: 'sis. veron' },
  cash:       { ja: '現金',                 en: 'Cash',           fi: 'Käteinen' },
  paypay:     { ja: 'PayPay',               en: 'PayPay',         fi: 'PayPay' },
  closeShop:  { ja: '閉店',                 en: 'Close',          fi: 'Sulje kassa' },
  unsent:     { ja: '未送信',               en: 'Unsent',         fi: 'Lähettämättä' },
  emptyOrder: { ja: '商品を押してください', en: 'Tap a product',  fi: 'Valitse tuote' },
  back:       { ja: '戻る',                 en: 'Back',           fi: 'Takaisin' },
  exact:      { ja: 'ちょうど',             en: 'Exact',          fi: 'Tasaraha' },
  reset:      { ja: 'やり直し',             en: 'Reset',          fi: 'Alusta' },
  done:       { ja: '完了',                 en: 'Done',           fi: 'Valmis' },
  received:   { ja: 'お預かり',             en: 'Received',       fi: 'Saatu' },
  confirmPaid:{ ja: '支払いを確認',         en: 'Confirm payment', fi: 'Vahvista maksu' },
  sample:     { ja: '試食・おまけ',         en: 'Sample · Gift',  fi: 'Maistiainen · Lahja' },
  undo:       { ja: '取り消す',             en: 'Undo',           fi: 'Peru' },
  recorded:   { ja: '記録しました',         en: 'Saved',          fi: 'Tallennettu' },
  undone:     { ja: '取り消しました',       en: 'Undone',         fi: 'Peruttu' },
  askUndoLast:{ ja: '直前の会計を取り消しますか？', en: 'Undo the last sale?', fi: 'Perutaanko edellinen myynti?' },
  keep:       { ja: 'やめる',               en: 'Keep it',        fi: 'Älä peru' },
  saveFailed: { ja: '記録できませんでした。紙に控えてください', en: 'Could not save. Please write it down', fi: 'Tallennus epäonnistui. Kirjaa paperille' },
  openingTitle:{ ja: '開店の準備',          en: 'Before opening', fi: 'Ennen avaamista' },
  bakedToday: { ja: '今日焼いた数',         en: 'Baked today',    fi: 'Tänään leivottu' },
  float:      { ja: '朝の釣り銭',           en: 'Opening float',  fi: 'Pohjakassa' },
  openRegister:{ ja: 'レジを開く',          en: 'Open register',  fi: 'Avaa kassa' },
  skipOpen:   { ja: '入れずに開く',         en: 'Open without counts', fi: 'Avaa ilman määriä' },
  left:       { ja: 'あと{n}',              en: '{n} left',       fi: '{n} jäljellä' },
  soldOut:    { ja: '売り切れ',             en: 'Sold out',       fi: 'Loppu' },
  expectedCash:{ ja: 'レジにあるはずの現金', en: 'Cash that should be in the till', fi: 'Kassassa pitäisi olla' },
  cashSales:  { ja: '現金の売上',           en: 'Cash sales',     fi: 'Käteismyynti' },
  notEntered: { ja: '未入力',               en: 'not entered',    fi: 'ei syötetty' },
  sendStatus: { ja: '送信の状態',           en: 'Sending',        fi: 'Lähetys' },
  allSent:    { ja: 'すべて送信済み',       en: 'All sent',       fi: 'Kaikki lähetetty' },
  unsentN:    { ja: '未送信 {n}件',         en: '{n} unsent',     fi: '{n} lähettämättä' },
  send:       { ja: '送信',                 en: 'Send',           fi: 'Lähetä' },
  sending:    { ja: '送信しています…',      en: 'Sending…',       fi: 'Lähetetään…' },
  todaySales: { ja: '今日の売上',           en: "Today's sales",  fi: 'Päivän myynti' },
  customers:  { ja: 'お客さま {n}人',       en: '{n} customers',  fi: '{n} asiakasta' },
  closeDay:   { ja: '閉店する',             en: 'Close the day',  fi: 'Sulje päivä' },
  closedAt:   { ja: '閉店済み {time}',      en: 'Closed at {time}', fi: 'Suljettu {time}' },
  closedMsg:  { ja: '閉店しました',         en: 'Closed for today', fi: 'Päivä on suljettu' },
  backToRegister:{ ja: 'レジに戻る',        en: 'Back to register', fi: 'Takaisin kassaan' },
  askAfterClose:{ ja: '閉店したあとです。会計を続けますか？', en: 'The day is closed. Continue with this sale?', fi: 'Päivä on suljettu. Jatketaanko myyntiä?' },
  continue:   { ja: '続ける',               en: 'Continue',       fi: 'Jatka' },
  next:       { ja: '次へ',                 en: 'Next',           fi: 'Seuraava' },
  history:    { ja: '履歴',                 en: 'History',        fi: 'Historia' },
  noSales:    { ja: 'この日の会計はありません', en: 'No sales on this day', fi: 'Ei myyntejä tänä päivänä' },
  salesN:     { ja: '{n}件',                en: '{n} sales',      fi: '{n} myyntiä' },
  voided:     { ja: '取り消し済み',         en: 'Voided',         fi: 'Peruttu' },
  askVoid:    { ja: 'この会計を取り消しますか？', en: 'Void this sale?', fi: 'Perutaanko tämä myynti?' },
  restore:    { ja: '元に戻す',             en: 'Restore',        fi: 'Palauta' },
  askRestore: { ja: 'この会計を元に戻しますか？', en: 'Restore this sale?', fi: 'Palautetaanko tämä myynti?' },
  restoredMsg:{ ja: '元に戻しました',       en: 'Restored',       fi: 'Palautettu' },
  toPaypay:   { ja: 'PayPayに変える',       en: 'Change to PayPay', fi: 'Vaihda PayPayksi' },
  toCash:     { ja: '現金に変える',         en: 'Change to cash', fi: 'Vaihda käteiseksi' },
  askMethod:  { ja: '支払い方法を変えますか？', en: 'Change the payment method?', fi: 'Vaihdetaanko maksutapa?' },
  change:     { ja: '変える',               en: 'Change',         fi: 'Vaihda' },
  changed:    { ja: '変更しました',         en: 'Changed',        fi: 'Muutettu' },
  settings:   { ja: '設定',                 en: 'Settings',       fi: 'Asetukset' },
  connection: { ja: 'シートとの接続',       en: 'Connection to the sheet', fi: 'Yhteys taulukkoon' },
  sendUrl:    { ja: '送信先のURL',          en: 'Web app URL',    fi: 'Verkkosovelluksen URL' },
  passphrase: { ja: '合言葉',               en: 'Passphrase',     fi: 'Tunnuslause' },
  show:       { ja: '表示',                 en: 'Show',           fi: 'Näytä' },
  save:       { ja: '保存',                 en: 'Save',           fi: 'Tallenna' },
  saved:      { ja: '保存しました',         en: 'Saved',          fi: 'Tallennettu' },
  testConn:   { ja: 'つながるか試す',       en: 'Test connection', fi: 'Testaa yhteys' },
  connOk:     { ja: 'つながりました',       en: 'Connected',      fi: 'Yhteys toimii' },
  working:    { ja: '確かめています…',      en: 'Checking…',      fi: 'Tarkistetaan…' },
  refetchMenu:{ ja: 'メニューを取り直す',   en: 'Reload menu',    fi: 'Lataa valikko uudelleen' },
  menuLoaded: { ja: 'メニューを取りました（商品 {p}・販売日 {d}）', en: 'Menu loaded ({p} products, {d} sale days)', fi: 'Valikko ladattu ({p} tuotetta, {d} myyntipäivää)' },
  menuBuiltIn:{ ja: 'いまのメニュー：アプリに入っているもの', en: 'Current menu: built into the app', fi: 'Nykyinen valikko: sovelluksen oma' },
  menuFrom:   { ja: 'いまのメニュー：シートから（{time} に取得）', en: 'Current menu: from the sheet (loaded {time})', fi: 'Nykyinen valikko: taulukosta (ladattu {time})' },
  errNotSet:  { ja: '送信先のURLと合言葉を入れてください', en: 'Enter the URL and the passphrase', fi: 'Syötä URL ja tunnuslause' },
  errUrl:     { ja: 'URLの形が違います（https://script.google.com/macros/s/…/exec）', en: 'The URL should look like https://script.google.com/macros/s/…/exec', fi: 'URL:n pitää olla muotoa https://script.google.com/macros/s/…/exec' },
  errOffline: { ja: 'つながりません（電波かURLを確かめてください）', en: 'Cannot connect (check the network or the URL)', fi: 'Yhteys ei toimi (tarkista verkko tai URL)' },
  errKey:     { ja: '合言葉が違います',     en: 'Wrong passphrase', fi: 'Väärä tunnuslause' },
  errNoKey:   { ja: 'シートの側で、合言葉がまだ決まっていません', en: 'No passphrase has been set on the sheet side', fi: 'Taulukon puolella ei ole vielä tunnuslausetta' },
  errServer:  { ja: 'シートの側でエラーが出ました', en: 'Error on the sheet side', fi: 'Virhe taulukon puolella' },
  offline_ready:     { ja: 'オフライン：電波がなくても開けます', en: 'Offline: ready (opens without a connection)', fi: 'Offline: valmis (aukeaa ilman yhteyttä)' },
  offline_preparing: { ja: 'オフライン：準備中（つながった状態で、もう一度開いてください）', en: 'Offline: preparing (open the app once more while connected)', fi: 'Offline: valmistellaan (avaa sovellus vielä kerran yhteyden ollessa päällä)' },
  offline_none:      { ja: 'オフライン：この開き方では使えません', en: 'Offline: not available here', fi: 'Offline: ei käytettävissä tässä' },
  screen_on:         { ja: '画面を消さない：効いています', en: 'Keep screen on: active', fi: 'Näyttö päällä: käytössä' },
  screen_off:        { ja: '画面を消さない：いまは効いていません', en: 'Keep screen on: not active now', fi: 'Näyttö päällä: ei käytössä nyt' },
  screen_none:       { ja: '画面を消さない：この端末では使えません（タブレットの設定で長くしてください）', en: 'Keep screen on: not supported (use the tablet settings)', fi: 'Näyttö päällä: ei tuettu (käytä tabletin asetuksia)' },
  reservations:{ ja: '予約',                 en: 'Reservations',   fi: 'Varaukset' },
  resCount:   { ja: '{n}件',                 en: '{n}',            fi: '{n} kpl' },
  openRes:    { ja: '予約を見る（{n}件）',   en: 'Reservations ({n})', fi: 'Varaukset ({n})' },
  addRes:     { ja: '予約を足す',           en: 'Add reservation', fi: 'Lisää varaus' },
  editRes:    { ja: '予約を直す',           en: 'Edit reservation', fi: 'Muokkaa varausta' },
  edit:       { ja: '直す',                 en: 'Edit',           fi: 'Muokkaa' },
  toCheckout: { ja: '会計へ',               en: 'Check out',      fi: 'Kassalle' },
  backToList: { ja: '一覧に戻る',           en: 'Back to list',   fi: 'Takaisin listaan' },
  pickupDate: { ja: '受け取り日',           en: 'Pickup date',    fi: 'Noutopäivä' },
  custName:   { ja: 'お名前',               en: 'Name',           fi: 'Nimi' },
  memo:       { ja: 'メモ',                 en: 'Note',           fi: 'Muistiinpano' },
  today:      { ja: '今日',                 en: 'Today',          fi: 'Tänään' },
  noDate:     { ja: '日付なし',             en: 'No date',        fi: 'Ei päivää' },
  resDone:    { ja: '受け取り済み',         en: 'Picked up',      fi: 'Noudettu' },
  resCancelled:{ ja: '取り消し',            en: 'Cancelled',      fi: 'Peruttu' },
  cancelRes:  { ja: 'この予約を取り消す',   en: 'Cancel this reservation', fi: 'Peru tämä varaus' },
  reopenRes:  { ja: '予約に戻す',           en: 'Reopen',         fi: 'Palauta varaukseksi' },
  showDone:   { ja: '済みも見る',           en: 'Show all',       fi: 'Näytä kaikki' },
  refetch:    { ja: '取り直す',             en: 'Refresh',        fi: 'Päivitä' },
  noRes:      { ja: '予約はありません',     en: 'No reservations', fi: 'Ei varauksia' },
  resFetched: { ja: 'シートから取りました（{time}）', en: 'Loaded from the sheet ({time})', fi: 'Haettu taulukosta ({time})' },
  resOffline: { ja: 'つながらないので、端末の中の予約を出しています', en: 'Offline: showing reservations saved on this device', fi: 'Ei yhteyttä: näytetään laitteen varaukset' },
  resLocalOnly:{ ja: '送信先が未設定なので、端末の中の予約だけを出しています', en: 'No sheet set: showing this device only', fi: 'Taulukkoa ei asetettu: vain tämän laitteen varaukset' },
  resOldSheet:{ ja: 'シートの側のコードが古いので、予約を取れません（Code.gs を入れ直してください）', en: 'The sheet script is old: update Code.gs to load reservations', fi: 'Taulukon skripti on vanha: päivitä Code.gs' },
  resNotToday:{ ja: '今日のレジにない商品があります', en: 'Some items are not on today’s menu', fi: 'Osa tuotteista ei ole tämän päivän valikoimassa' },
  payRest:    { ja: 'ほかの商品だけ会計する', en: 'Check out the rest', fi: 'Veloita muut tuotteet' },  thisDevice: { ja: 'この端末',             en: 'This device',    fi: 'Tämä laite' },
  practice:   { ja: '練習モード',           en: 'Practice mode',  fi: 'Harjoitustila' },
  practiceNote:{ ja: '練習の会計は売上に入れず、シートにも送りません', en: 'Practice sales are not counted and not sent to the sheet', fi: 'Harjoitusmyyntejä ei lasketa eikä lähetetä taulukkoon' },
  sound:      { ja: '効果音',               en: 'Sound effects',  fi: 'Äänitehosteet' },
  soundNote:  { ja: '押したときの音と、会計の音', en: 'Tap sound and checkout chime', fi: 'Napautusääni ja kassan kilahdus' },
  voice:      { ja: 'Kiitos の音声',        en: 'Thank-you voice', fi: 'Kiitos-ääni' },
  voice_file: { ja: '録音した声を使います', en: 'Uses the recorded voice', fi: 'Käyttää äänitettyä ääntä' },
  voice_tts:  { ja: 'この端末の読み上げを使います（録音を置くと、そちらを使います）', en: 'Uses this device’s speech (a recording is used if you add one)', fi: 'Käyttää laitteen puhetta (äänite käytetään, jos lisäät sen)' },
  voice_none: { ja: 'この端末にはフィンランド語の読み上げがありません。録音を置いてください', en: 'No Finnish speech on this device. Please add a recording', fi: 'Laitteessa ei ole suomenkielistä puhetta. Lisää äänite' },
  tryIt:      { ja: '試す',                 en: 'Try',            fi: 'Kokeile' },
  on:         { ja: 'オン',                 en: 'On',             fi: 'Päällä' },
  off:        { ja: 'オフ',                 en: 'Off',            fi: 'Pois' },
  redoOpening:{ ja: '開店の準備を開く',     en: 'Open "Before opening"', fi: 'Avaa ”Ennen avaamista”' },
  reopenDay:  { ja: '閉店を取り消す',       en: 'Reopen the day', fi: 'Avaa päivä uudelleen' },
  reopened:   { ja: '閉店を取り消しました', en: 'The day is open again', fi: 'Päivä on taas auki' },
  clearPractice:{ ja: '練習の記録を消す（{n}件）', en: 'Delete practice records ({n})', fi: 'Poista harjoitusmyynnit ({n})' },
  clearAll:   { ja: 'この端末の記録をすべて消す（{n}件）', en: 'Delete all records on this device ({n})', fi: 'Poista kaikki tämän laitteen tiedot ({n})' },
  askClearPractice:{ ja: '練習の記録を消しますか？', en: 'Delete the practice records?', fi: 'Poistetaanko harjoitusmyynnit?' },
  askClearAll:{ ja: 'この端末の記録をすべて消しますか？元に戻せません', en: 'Delete all records on this device? This cannot be undone', fi: 'Poistetaanko kaikki tiedot tältä laitteelta? Tätä ei voi perua' },
  unsentWarn: { ja: 'まだ送っていない会計 {n}件も消えます', en: '{n} unsent sales will be deleted too', fi: 'Myös {n} lähettämätöntä myyntiä poistetaan' },
  delete:     { ja: '消す',                 en: 'Delete',         fi: 'Poista' },
  deleted:    { ja: '消しました',           en: 'Deleted',        fi: 'Poistettu' },
  langName:   { ja: '日本語',               en: 'English',        fi: 'Suomi' },
};

let current = DEFAULT_LANG;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (LANGS.includes(saved)) current = saved;
} catch { /* 保存が使えない環境では初期値のまま */ }
document.documentElement.lang = current;

export function getLang() {
  return current;
}

export function setLang(lang) {
  if (!LANGS.includes(lang) || lang === current) return;
  current = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* 覚えられなくても切り替えはする */ }
  document.documentElement.lang = lang;
  window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

/** 画面の文言。lang を省くと、いま選んでいる言語。 */
export function t(key, lang = current) {
  const entry = TEXT[key];
  if (!entry) return key;
  return entry[lang] ?? entry.ja;
}

/** 商品名。その言語の名前が空なら、fi → en → ja の順で埋める。 */
export function productName(product, lang = current) {
  const n = product.name || {};
  return n[lang] || n.fi || n.en || n.ja || product.id;
}
