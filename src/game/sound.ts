/** 효과음: 외부 파일 없이 WebAudio로 합성 */
import type { Kind } from '../data/content';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
function ac() {
  if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.25; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.5, slide = 1) {
  const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master!); o.start(t); o.stop(t + dur);
}
function noise(dur: number, vol = 0.4) {
  const c = ac(), b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(), g = c.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(master!); s.start();
}
export const sfx = {
  rub: () => tone(300 + Math.random() * 200, 0.04, 'triangle', 0.12, 1.3),
  // 뽁! 짧게 위로 튀는 방울 소리 + 아주 짧은 클릭
  pop: (k: Kind) => {
    const base = { orb: 380, twin: 420, bomb: 220, runner: 520, fever: 340, rainbow: 480, chest: 240, crystal: 460, star: 640, gold: 300, diamond: 560, cosmic: 260 }[k] * (0.9 + Math.random() * 0.2);
    tone(base, 0.06, 'sine', 0.55, 3.2); noise(0.012, 0.25);
    if (k !== 'orb' && k !== 'twin' && k !== 'bomb' && k !== 'runner') setTimeout(() => { tone(base * 1.6, 0.07, 'sine', 0.45, 2.6); noise(0.01, 0.2); }, 55);
    if (k === 'diamond' || k === 'cosmic' || k === 'star') setTimeout(() => tone(base * 2.4, 0.12, 'triangle', 0.3, 1.8), 110);
  },
  buy: () => { tone(520, 0.1, 'triangle', 0.4, 1.5); setTimeout(() => tone(780, 0.15, 'triangle', 0.4, 1.3), 70); },
  skill: (id: 'fire' | 'lightning' | 'ice' | 'blackhole' | 'poison') => {
    if (id === 'fire') { noise(0.25, 0.2); tone(120, 0.25, 'sawtooth', 0.15, 0.5); }
    else if (id === 'lightning') { noise(0.08, 0.25); tone(1800, 0.1, 'square', 0.08, 0.3); }
    else if (id === 'ice') tone(1400, 0.3, 'sine', 0.15, 1.5);
    else if (id === 'poison') { tone(180, 0.18, 'sine', 0.2, 0.6); setTimeout(() => tone(240, 0.12, 'sine', 0.15, 0.7), 80); }
    else tone(200, 0.6, 'sawtooth', 0.2, 4);
  },
  overload: () => { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'sawtooth', 0.16, 1.02), i * 60)); noise(0.6, 0.25); },
};
