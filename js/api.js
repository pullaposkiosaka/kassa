// シートの受け口（Google Apps Script のウェブアプリ）とのやりとり。
// 送信先のURLと合言葉は、コードには書かない。設定の画面で入れたものを、呼ぶ側から受け取る。

/** 送信先として受け付けるURLの形（Apps Script のウェブアプリだけ） */
export function validUrl(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(url ?? '').trim());
}

/** 失敗の種類を code に持つエラー：'not-set' 'bad-url' 'offline' 'bad-key' 'no-key' 'server' */
export class ApiError extends Error {
  constructor(code, message = code) {
    super(message);
    this.code = code;
  }
}

/**
 * 受け口を呼ぶ。うまくいけば返事（{ ok: true, ... }）を返し、だめなら ApiError を投げる。
 * @param {{ url: string, key: string }} settings
 * @param {'ping'|'menu'|'sync'} action
 */
export async function callApi(settings, action, payload = {}, { timeoutMs = 20000, fetchFn = fetch } = {}) {
  const url = String(settings?.url ?? '').trim();
  const key = String(settings?.key ?? '');
  if (!url || !key) throw new ApiError('not-set');
  if (!validUrl(url)) throw new ApiError('bad-url');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetchFn(url, {
      method: 'POST',
      // text/plain にして、事前の問い合わせ（preflight）なしで送る。中身はJSON。
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, key, action }),
      redirect: 'follow',
      credentials: 'omit',
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new ApiError('offline', String(e?.message ?? e));
  } finally {
    clearTimeout(timer);
  }

  let data;
  try {
    data = await res.json();
  } catch {
    // JSONでない返事（URL違い、公開の設定違いなど）
    throw new ApiError('server', `HTTP ${res.status}`);
  }
  if (!data?.ok) {
    const code = ['bad-key', 'no-key'].includes(data?.error) ? data.error : 'server';
    throw new ApiError(code, data?.message ?? data?.error ?? 'server');
  }
  return data;
}
