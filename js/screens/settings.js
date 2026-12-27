// 設定の画面（ロゴの長押しで開く）。
// 左：シートとの接続（送信先のURL・合言葉・つながるか試す・メニューを取り直す）
// 右：この端末（練習モード・音・開店の準備・閉店の取り消し・記録を消す）
//
// 送信先のURLと合言葉は、ここで入れて端末の中に保存する。コードには書かない。

import { h } from '../dom.js';
import { t } from '../i18n.js';

/**
 * @param {object} opts
 * @param {() => object} opts.getState
 *   { url, key, practice, sound, menuTime(取得した時刻。アプリのメニューなら null),
 *     closed, practiceCount, totalCount }
 * @param {(v: {url: string, key: string}) => Promise<string>} opts.onSave       返す文字を下に出す
 * @param {(v: {url: string, key: string}) => Promise<string>} opts.onTest
 * @param {(v: {url: string, key: string}) => Promise<string>} opts.onFetchMenu
 * @param {(name: 'practice'|'sound', value: boolean) => Promise<void>} opts.onToggle
 * @param {() => void} opts.onOpening
 * @param {() => Promise<void>} opts.onReopen
 * @param {() => Promise<void>} opts.onClearPractice
 * @param {() => Promise<void>} opts.onClearAll
 * @param {() => void} opts.onBack
 */
export function createSettings(opts) {
  const root = h('div', { class: 'settings' });
  // 打ちかけの文字（描き直しても消さない）
  let draft = null;
  let showKey = false;
  let message = '';
  let busy = false;

  function render() {
    const s = opts.getState();
    draft ??= { url: s.url, key: s.key };

    const urlInput = h('input', {
      class: 'field', type: 'url', inputmode: 'url', value: draft.url,
      placeholder: 'https://script.google.com/macros/s/…/exec',
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      oninput: (e) => { draft.url = e.target.value.trim(); },
    });
    const keyInput = h('input', {
      class: 'field' + (showKey ? '' : ' masked'), type: 'text', value: draft.key,
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      oninput: (e) => { draft.key = e.target.value; },
    });

    // 接続のボタン：押したら結果を下に出す
    const run = (fn) => async () => {
      if (busy) return;
      busy = true; message = t('working'); render();
      try { message = await fn({ ...draft }); } catch (e) { message = String(e?.message ?? e); }
      busy = false; render();
    };
    const toggle = (name, value) => h('button', {
      type: 'button', class: 'switch' + (value ? ' is-on' : ''), 'aria-pressed': String(value),
      onclick: async () => { await opts.onToggle(name, !value); render(); },
    }, value ? t('on') : t('off'));
    const act = (fn) => async () => { await fn(); render(); };

    root.replaceChildren(
      h('section', { class: 'settings-card' }, [
        h('h2', { class: 'settings-title' }, t('connection')),
        h('label', { class: 'field-label' }, [t('sendUrl'), urlInput]),
        h('label', { class: 'field-label' }, [
          t('passphrase'),
          h('span', { class: 'field-row' }, [
            keyInput,
            h('button', { type: 'button', class: 'switch' + (showKey ? ' is-on' : ''), onclick: () => { showKey = !showKey; render(); } }, t('show')),
          ]),
        ]),
        h('div', { class: 'settings-buttons' }, [
          h('button', { type: 'button', class: 'primary', disabled: busy, onclick: run(opts.onSave) }, t('save')),
          h('button', { type: 'button', disabled: busy, onclick: run(opts.onTest) }, t('testConn')),
          h('button', { type: 'button', disabled: busy, onclick: run(opts.onFetchMenu) }, t('refetchMenu')),
        ]),
        h('p', { class: 'settings-message', role: 'status' }, message),
        h('p', { class: 'settings-note' },
          s.menuTime ? t('menuFrom').replace('{time}', s.menuTime) : t('menuBuiltIn')),
      ]),
      h('section', { class: 'settings-card' }, [
        h('h2', { class: 'settings-title' }, t('thisDevice')),
        h('div', { class: 'setting-row' }, [
          h('span', {}, [t('practice'), h('small', {}, t('practiceNote'))]),
          toggle('practice', s.practice),
        ]),
        h('div', { class: 'setting-row' }, [
          h('span', {}, [t('sound'), h('small', {}, t('soundNote'))]),
          h('button', { type: 'button', class: 'switch', onclick: opts.onTrySound }, t('tryIt')),
          toggle('sound', s.sound),
        ]),
        h('div', { class: 'setting-row' }, [
          h('span', {}, [t('voice'), h('small', {}, t('voice_' + s.voiceSource))]),
          h('button', { type: 'button', class: 'switch', disabled: s.voiceSource === 'none', onclick: act(opts.onTryVoice) }, t('tryIt')),
          toggle('voice', s.voice),
        ]),
        // 端末の状態（試しの会計の日に、ここで確かめる）
        h('p', { class: 'settings-note' }, t('offline_' + s.offline)),
        h('p', { class: 'settings-note' }, t('screen_' + s.screenLock)),
        h('div', { class: 'settings-buttons is-column' }, [
          h('button', { type: 'button', class: 'primary', onclick: opts.onReservations }, t('openRes').replace('{n}', s.resCount)),
          h('button', { type: 'button', onclick: opts.onOpening }, t('redoOpening')),
          s.closed && h('button', { type: 'button', onclick: act(opts.onReopen) }, t('reopenDay')),
          h('button', { type: 'button', class: 'quiet', disabled: s.practiceCount === 0, onclick: act(opts.onClearPractice) },
            t('clearPractice').replace('{n}', s.practiceCount)),
          h('button', { type: 'button', class: 'quiet danger', disabled: s.totalCount === 0, onclick: act(opts.onClearAll) },
            t('clearAll').replace('{n}', s.totalCount)),
        ]),
      ]),
      h('div', { class: 'settings-actions' }, [
        h('button', { type: 'button', class: 'back-btn', onclick: opts.onBack }, t('backToRegister')),
      ]),
    );
  }

  render();
  return { el: root, refresh: render };
}
