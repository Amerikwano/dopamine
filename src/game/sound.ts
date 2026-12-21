/** 효과음: 외부 파일 없이 WebAudio로 합성 */
import type { SkillId } from '../data/skills';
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
  click: (combo: number) => tone(420 + Math.min(combo, 100) * 6, 0.08, 'triangle', 0.35, 1.4),
  milestone: () => { tone(660, 0.15, 'square', 0.2); setTimeout(() => tone(990, 0.2, 'square', 0.2), 80); },
  buy: () => { tone(520, 0.1, 'triangle', 0.4, 1.5); setTimeout(() => tone(780, 0.15, 'triangle', 0.4, 1.3), 70); },
  skill: (id: SkillId) => {
    if (id === 'fire') { noise(0.25, 0.25); tone(120, 0.25, 'sawtooth', 0.2, 0.5); }
    else if (id === 'lightning') { noise(0.08, 0.3); tone(1800, 0.1, 'square', 0.1, 0.3); }
    else if (id === 'ice') tone(1400, 0.3, 'sine', 0.2, 1.5);
    else if (id === 'dimension') tone(200, 0.5, 'sawtooth', 0.25, 4);
    else { tone(880, 0.5, 'sine', 0.2); tone(1320, 0.5, 'sine', 0.15); }
  },
  overload: () => { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'sawtooth', 0.18, 1.02), i * 60)); noise(0.6, 0.3); },
};
