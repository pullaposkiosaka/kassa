// 効果音と「Kiitos」の音声。どちらも、ふだんは鳴らさない（設定の画面で選べる）。
//
// 効果音：音のファイルは持たず、その場で作る（やわらかい木の音と、小さな鈴の音）。
// 音声　：audio/kiitos.m4a（または kiitos.mp3）に録音があれば、それを鳴らす。
//         なければ、タブレットにフィンランド語の読み上げがあるときだけ、それで読む。

export const THANKS_TEXT = 'Kiitos paljon! Tervetuloa uudelleen!';
const VOICE_FILES = ['audio/kiitos.m4a', 'audio/kiitos.mp3'];

let soundOn = false;
let voiceOn = false;
let ctx = null;
let recorded = null;        // 録音（読み込めたとき）
let recordedTried = false;

export function setSound(on) { soundOn = !!on; }
export function setVoice(on) { voiceOn = !!on; if (voiceOn) prepareVoice(); }

function audio() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 1つの音：高さ freq、長さ sec、大きさ vol。type は波の形。
function tone(ac, { freq, to, at = 0, sec, vol, type = 'sine' }) {
  const start = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + sec);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + sec);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + sec + 0.02);
}

// 短い雑音（レジの引き出しの「カチャ」）
function click(ac, { at = 0, sec = 0.05, vol = 0.12 }) {
  const start = ac.currentTime + at;
  const n = Math.floor(ac.sampleRate * sec);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(start);
}

/** 入力の音：ボタンを押したときの、やわらかい「コッ」 */
export function tap() {
  if (!soundOn) return;
  try {
    const ac = audio();
    tone(ac, { freq: 720, to: 480, sec: 0.07, vol: 0.16 });
    tone(ac, { freq: 1440, sec: 0.03, vol: 0.04, type: 'triangle' });
  } catch { /* 音が出せない環境では何もしない */ }
}

/** 会計の音：引き出しの「カチャ」と、鈴の「チーン」 */
export function chime({ force = false } = {}) {
  if (!soundOn && !force) return;
  try {
    const ac = audio();
    click(ac, { at: 0 });
    click(ac, { at: 0.07, vol: 0.08 });
    // 鈴：2つの音を少しずらして重ねる（上の倍音を小さく足して、金属の響きにする）
    for (const [freq, at] of [[1318.5, 0.12], [1975.5, 0.2]]) {
      tone(ac, { freq, at, sec: 1.1, vol: 0.14 });
      tone(ac, { freq: freq * 2.76, at, sec: 0.5, vol: 0.03 });
    }
  } catch { /* 何もしない */ }
}

// ---------- 音声 ----------

/** 録音があれば読み込んでおく（なければ何もしない） */
export async function prepareVoice() {
  if (recordedTried) return;
  recordedTried = true;
  for (const path of VOICE_FILES) {
    try {
      const res = await fetch(path);
      if (!res.ok) continue;
      const ac = ctx ?? (ctx = new (window.AudioContext || window.webkitAudioContext)());
      recorded = await ac.decodeAudioData(await res.arrayBuffer());
      return;
    } catch { /* 次のファイルを試す */ }
  }
}

function finnishVoice() {
  if (!('speechSynthesis' in window)) return null;
  return speechSynthesis.getVoices().find((v) => /^fi/i.test(v.lang)) ?? null;
}
// 読み上げの声の一覧は、あとから届くことがある
if ('speechSynthesis' in window) speechSynthesis.getVoices();

/** いま使える音声：'file' 録音 / 'tts' タブレットの読み上げ / 'none' なし */
export function voiceSource() {
  if (recorded) return 'file';
  return finnishVoice() ? 'tts' : 'none';
}

/** 「Kiitos paljon! Tervetuloa uudelleen!」と言う */
export function sayThanks({ force = false, delayMs = 0 } = {}) {
  if (!voiceOn && !force) return;
  setTimeout(() => {
    try {
      if (recorded) {
        const ac = audio();
        const src = ac.createBufferSource();
        src.buffer = recorded;
        src.connect(ac.destination);
        src.start();
        return;
      }
      const voice = finnishVoice();
      if (!voice) return;   // フィンランド語の声がなければ読まない（ほかの言語の声で読むと変になる）
      const say = new SpeechSynthesisUtterance(THANKS_TEXT);
      say.voice = voice;
      say.lang = voice.lang;
      say.rate = 0.95;
      speechSynthesis.cancel();
      speechSynthesis.speak(say);
    } catch { /* 何もしない */ }
  }, delayMs);
}
