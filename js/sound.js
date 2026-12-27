// 押したときの小さな音。ふだんは鳴らさない（設定の画面で選べる）。
// 音のファイルは持たず、その場で短い音を作る。

let enabled = false;
let ctx = null;

export function setSound(on) {
  enabled = !!on;
}

export function beep() {
  if (!enabled) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch { /* 音が出せない環境では何もしない */ }
}
