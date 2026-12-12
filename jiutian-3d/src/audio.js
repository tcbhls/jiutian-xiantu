import { createSoundscape, musicCue } from "./soundscape.js";
let score = null;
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
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  score = createSoundscape(ctx,bgmBus,sfxBus,noiseBuf);
  state.started = true; applyVol();
}
function applyVol() {
  if (!ctx) return;
  sfxBus.gain.setTargetAtTime(state.sfx ? 0.5 : 0, ctx.currentTime, 0.05);
  bgmBus.gain.setTargetAtTime(state.bgm ? 0.34 : 0, ctx.currentTime, 0.4);
  score?.set(state.mood,state.bgm,state.sfx);
}
export function setAudio(o) { Object.assign(state, o); applyVol(); }
export function audioState() { return state; }
export function setMood(m,map,breaking=false) {
  const mood = musicCue(map,m,breaking);
  if (state.mood===mood) return;
  state.mood=mood; score?.set(mood,state.bgm,state.sfx);
}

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
  musicStats:()=>score?.stats(), musicPause:on=>score?.pause(on), musicCue, musicSet:setMood, musicOpt:setAudio, musicState:audioState,
  swing(i=0,style="sword") { return score?.swing(i,style); },
  hit(crit,style="sword") { return score?.hit(crit,style); },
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
