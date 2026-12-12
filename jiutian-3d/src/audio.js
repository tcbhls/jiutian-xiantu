// 音频：全部用 WebAudio 实时合成，没有任何音频文件。音效是芯片风格的短音；配乐是五声音阶的古筝式拨弦。
let ctx = null, master = null, sfxBus = null, bgmBus = null, noiseBuf = null;
const state = { sfx: true, bgm: true, mood: "town", started: false };

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master);
  bgmBus = ctx.createGain(); bgmBus.gain.value = 0.0; bgmBus.connect(master);
  // 简易回声，让拨弦有点空间感
  const d = ctx.createDelay(1); d.delayTime.value = 0.33; const fb = ctx.createGain(); fb.gain.value = 0.28; const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
  bgmBus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  state.started = true; applyVol(); schedule();
}
function applyVol() {
  if (!ctx) return;
  sfxBus.gain.setTargetAtTime(state.sfx ? 0.5 : 0, ctx.currentTime, 0.05);
  bgmBus.gain.setTargetAtTime(state.bgm ? 0.34 : 0, ctx.currentTime, 0.4);
}
export function setAudio(o) { Object.assign(state, o); applyVol(); }
export function audioState() { return state; }
export function setMood(m) { state.mood = m; }

function tone(freq, dur, type = "square", vol = 0.3, slide = 0, when = 0, bus = sfxBus) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, freq = 2000, q = 1, type = "bandpass", slide = 0, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

export const sfx = {
  swing(i = 0) { noise(0.14, 0.26, 900 + i * 500, 0.8, "bandpass", 3.2); },
  hit(crit) { noise(0.09, 0.42, 1400, 0.7, "highpass"); tone(crit ? 240 : 170, 0.12, "square", 0.24, 0.4); if (crit) tone(900, 0.2, "triangle", 0.2, 1.6, 0.02); },
  hurt() { tone(190, 0.2, "sawtooth", 0.28, 0.45); noise(0.12, 0.3, 500, 1); },
  dash() { noise(0.2, 0.22, 500, 0.6, "bandpass", 5); },
  step() { noise(0.045, 0.07, 700 + Math.random() * 400, 1.5, "bandpass"); },
  cast() { tone(520, 0.3, "triangle", 0.24, 2.4); tone(780, 0.3, "sine", 0.14, 2.0, 0.04); noise(0.3, 0.12, 3000, 2, "bandpass", 2); },
  fly() { tone(1200, 0.18, "square", 0.1, 0.5); noise(0.16, 0.16, 4000, 2, "bandpass", 0.4); },
  rain() { for (let i = 0; i < 6; i++) tone(700 + i * 110, 0.16, "triangle", 0.14, 1.6, i * 0.05); },
  boom() { noise(0.45, 0.55, 220, 0.6, "lowpass", 0.3); tone(90, 0.4, "sine", 0.5, 0.4); },
  pickup() { tone(880, 0.08, "square", 0.16); tone(1320, 0.14, "square", 0.16, 1, 0.07); },
  coin() { tone(1568, 0.06, "square", 0.12); tone(2093, 0.12, "square", 0.12, 1, 0.05); },
  ui() { tone(660, 0.05, "square", 0.1); },
  talk() { tone(420 + Math.random() * 120, 0.03, "square", 0.05); },
  open() { tone(392, 0.08, "triangle", 0.18); tone(587, 0.12, "triangle", 0.18, 1, 0.07); },
  quest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.2, 1, i * 0.09)); },
  level() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.34, "triangle", 0.24, 1, i * 0.085); tone(f * 2, 0.3, "sine", 0.08, 1, i * 0.085); }); noise(0.9, 0.12, 5000, 3, "bandpass", 1.6); },
  heal() { tone(523, 0.16, "sine", 0.22, 1.5); tone(784, 0.24, "sine", 0.2, 1.25, 0.1); },
  die() { tone(160, 0.3, "square", 0.2, 0.3); noise(0.25, 0.22, 400, 1, "lowpass", 0.4); },
  howl() { tone(300, 0.6, "sawtooth", 0.14, 1.9); tone(310, 0.6, "triangle", 0.12, 1.85, 0.03); },
  arrow() { noise(0.1, 0.2, 2600, 3, "bandpass", 0.5); },
  warn() { tone(196, 0.28, "square", 0.2); tone(185, 0.28, "square", 0.2, 1, 0.3); },
  lose() { [392, 349, 294, 220].forEach((f, i) => tone(f, 0.45, "triangle", 0.22, 1, i * 0.22)); }
};

/* ---------- 配乐：拨弦合成 + 五声音阶乐句 ---------- */
function pluck(freq, when, vol = 0.2, dur = 1.6) {
  const t = ctx.currentTime + when, g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = "lowpass"; f.frequency.setValueAtTime(Math.min(6000, freq * 7), t); f.frequency.exponentialRampToValueAtTime(freq * 1.4, t + dur * 0.7);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [mul, type, v] of [[1, "triangle", 1], [2, "sine", 0.35], [3.01, "sine", 0.12]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = freq * mul; og.gain.value = v; o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 0.05); }
  f.connect(g); g.connect(bgmBus);
}
function pad(freq, when, dur, vol = 0.05) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + dur + 0.05);
}
const N = (semi) => 220 * Math.pow(2, semi / 12);
// 宫调五声（相对 A）：0 2 4 7 9
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const SONGS = {
  town:   { bpm: 76, root: 3, bass: [0, 0, 3, 2], phr: [[4, 5, 7, 5, 4, 2, 4, -1], [5, 7, 8, 7, 5, 4, 5, -1], [7, 5, 4, 2, 1, 2, 4, -1], [2, 4, 5, 4, 2, 1, 0, -1]] },
  wild:   { bpm: 66, root: 0, bass: [0, 3, 2, 0], phr: [[2, -1, 4, 5, -1, 4, 2, -1], [5, -1, 7, 5, 4, -1, 2, -1], [1, 2, 4, -1, 2, 1, 0, -1], [4, -1, 2, -1, 1, -1, 0, -1]] },
  battle: { bpm: 132, root: -2, bass: [0, 0, 2, 3], phr: [[4, 4, 5, 4, 7, 5, 4, 2], [5, 5, 7, 5, 8, 7, 5, 4], [7, 5, 4, 5, 7, 8, 9, 7], [4, 2, 4, 5, 4, 2, 1, 0]] },
  boss:   { bpm: 148, root: -4, bass: [0, 0, 1, 3], phr: [[5, 4, 5, 7, 5, 4, 2, 4], [7, 5, 7, 8, 7, 5, 4, 5], [9, 8, 7, 5, 7, 5, 4, 2], [4, 5, 4, 2, 1, 2, 1, 0]] }
};
let bar = 0, nextT = 0;
function schedule() {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (nextT < now) nextT = now + 0.1;
  while (nextT < now + 1.2) {
    const s = SONGS[state.mood] || SONGS.town, beat = 60 / s.bpm, phr = s.phr[bar % s.phr.length], w = nextT - now, fast = s.bpm > 110;
    const step = fast ? beat / 2 : beat / 2;
    phr.forEach((n, i) => {
      if (n < 0) return;
      if (!fast && Math.random() < 0.12) return;                        // 慢曲留白
      pluck(N(s.root + PENTA[n]), w + i * step, fast ? 0.15 : 0.2, fast ? 0.7 : 2.0);
      if (!fast && i % 4 === 0 && Math.random() < 0.5) pluck(N(s.root + PENTA[Math.max(0, n - 2)]) / 2, w + i * step + 0.02, 0.1, 2.2);
    });
    const b = N(s.root + PENTA[s.bass[bar % s.bass.length]]) / 4;
    if (fast) { for (let i = 0; i < 8; i++) { tone(b * (i % 2 ? 2 : 1), step * 0.8, "triangle", 0.2, 1, w + i * step, bgmBus); if (i % 2 === 0) { const t = ctx.currentTime + w + i * step, sN = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); sN.buffer = noiseBuf; f.type = i % 4 ? "highpass" : "lowpass"; f.frequency.value = i % 4 ? 5000 : 160; g.gain.setValueAtTime(i % 4 ? 0.06 : 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); sN.connect(f); f.connect(g); g.connect(bgmBus); sN.start(t); sN.stop(t + 0.1); } } }
    else { pad(b * 2, w, step * 8, 0.06); pad(b * 3, w, step * 8, 0.03); pluck(b * 2, w, 0.12, 3); }
    nextT += step * 8; bar++;
  }
  setTimeout(schedule, 300);
}
