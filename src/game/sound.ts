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
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master!); o.start(t); o.stop(t + dur);
}
function noise(dur: number, vol = 0.4) {
  const c = ac(), b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(), g = c.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(master!); s.start();
}
export const sfx = {
  rub: () => tone(300 + Math.random() * 200, 0.04, 'triangle', 0.12, 1.3),
  pop: (k: Kind) => { const f = { orb: 700, crystal: 900, gold: 520, diamond: 1200 }[k]; tone(f, 0.12, 'triangle', 0.35, 1.6); if (k !== 'orb') setTimeout(() => tone(f * 1.5, 0.15, 'sine', 0.25), 60); },
  buy: () => { tone(520, 0.1, 'triangle', 0.4, 1.5); setTimeout(() => tone(780, 0.15, 'triangle', 0.4, 1.3), 70); },
  skill: (id: 'fire' | 'lightning' | 'ice' | 'blackhole') => {
    if (id === 'fire') { noise(0.25, 0.2); tone(120, 0.25, 'sawtooth', 0.15, 0.5); }
    else if (id === 'lightning') { noise(0.08, 0.25); tone(1800, 0.1, 'square', 0.08, 0.3); }
    else if (id === 'ice') tone(1400, 0.3, 'sine', 0.15, 1.5);
    else tone(200, 0.6, 'sawtooth', 0.2, 4);
  },
  overload: () => { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'sawtooth', 0.16, 1.02), i * 60)); noise(0.6, 0.25); },
};
