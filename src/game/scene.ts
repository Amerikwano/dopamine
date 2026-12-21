/** Phaser 렌더링: 에너지 코어, 클릭 파티클, 스킬 이펙트, 오버로드 연출. 게임 규칙은 없다(Game Core 담당). */
import Phaser from 'phaser';
import { SKILL, type SkillId } from '../data/skills';
import { fmt, type GameEvent } from './core/engine';
import { onGameEvent, useGame } from '../store/gameStore';

const PINK = 0xff4fd8, PURPLE = 0x8b5cff, GOLD = 0xffd34d;

export class CoreScene extends Phaser.Scene {
  private core!: Phaser.GameObjects.Container;
  private glow!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private comboText!: Phaser.GameObjects.Text;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private r = 80; private cx = 0; private cy = 0; private t = 0; private overload = false;
  private off?: () => void;

  constructor() { super('core'); }

  create() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16); g.clear();
    for (let i = 32; i > 0; i -= 2) { g.fillStyle(0xffffff, 0.04 + (1 - i / 32) * 0.08); g.fillCircle(32, 32, i); }
    g.generateTexture('soft', 64, 64); g.destroy();

    this.glow = this.add.image(0, 0, 'soft').setTint(PURPLE).setBlendMode(Phaser.BlendModes.ADD);
    const body = this.add.graphics();
    this.core = this.add.container(0, 0, [body]);
    this.ring = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.comboText = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '900', color: '#ff7ae6', stroke: '#1a0b2e', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
    this.sparks = this.add.particles(0, 0, 'dot', { lifespan: 600, speed: { min: 120, max: 380 }, scale: { start: 0.6, end: 0 }, blendMode: 'ADD', emitting: false });

    const drawBody = () => {
      body.clear();
      const r = this.r;
      for (let i = 6; i >= 1; i--) { body.fillStyle(i % 2 ? PURPLE : PINK, 0.12 + (6 - i) * 0.05); body.fillCircle(0, 0, r * (0.55 + i * 0.08)); }
      body.fillStyle(0xffffff, 0.95); body.fillCircle(0, 0, r * 0.28);
      body.lineStyle(3, 0xffffff, 0.6); body.strokeCircle(0, 0, r);
    };
    const layout = () => {
      const { width: w, height: h } = this.scale;
      this.cx = w / 2; this.cy = h * 0.48; this.r = Math.min(w, h) * 0.2;
      this.core.setPosition(this.cx, this.cy); this.glow.setPosition(this.cx, this.cy).setScale((this.r * 3.2) / 64);
      this.comboText.setPosition(this.cx, this.cy - this.r - 46);
      drawBody();
    };
    layout(); this.scale.on('resize', layout);

    // 클릭 대상: 코어(여유 있는 반경)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (Phaser.Math.Distance.Between(p.x, p.y, this.cx, this.cy) <= this.r * 1.35) useGame.getState().tap({ x: p.x, y: p.y });
    });
    this.off = onGameEvent((e, pos) => this.onEvent(e, pos));
    this.events.once('shutdown', () => this.off?.());
    this.tweens.add({ targets: this.glow, alpha: { from: 0.7, to: 1 }, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private get low() { return useGame.getState().game.settings.quality === 'low'; }

  update(_: number, dms: number) {
    this.t += dms / 1000;
    const s = useGame.getState().game;
    const owned = (Object.keys(SKILL) as SkillId[]).filter((k) => s.skills[k].level > 0);
    this.ring.clear();
    // 보유 스킬마다 코어를 도는 궤도 — 스킬을 살수록 코어가 화려해진다
    owned.forEach((k, i) => {
      const rr = this.r * (1.15 + i * 0.12), a = this.t * (0.8 + i * 0.35) * (i % 2 ? -1 : 1) * (this.overload ? 3 : 1);
      this.ring.lineStyle(2 + s.skills[k].level * 0.25, SKILL[k].color, 0.75);
      this.ring.beginPath(); this.ring.arc(this.cx, this.cy, rr, a, a + 0.6 + s.skills[k].level * 0.12); this.ring.strokePath();
      this.ring.fillStyle(SKILL[k].color, 1); this.ring.fillCircle(this.cx + Math.cos(a) * rr, this.cy + Math.sin(a) * rr, 3 + s.skills[k].level * 0.3);
    });
    this.core.rotation += (dms / 1000) * (this.overload ? 2 : 0.3);
    if (s.combo.count < 2 && this.comboText.alpha > 0) this.comboText.setAlpha(Math.max(0, this.comboText.alpha - dms / 300));
  }

  private popup(x: number, y: number, text: string, color: string, size = 20) {
    const t = this.add.text(x, y, text, { fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, fontStyle: '800', color, stroke: '#0b0620', strokeThickness: 4 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 70, alpha: 0, duration: 900, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
  private burst(x: number, y: number, color: number, n: number) {
    this.sparks.setParticleTint(color); this.sparks.explode(this.low ? Math.ceil(n / 3) : n, x, y);
  }
  private around(dist = 1) { const a = Math.random() * Math.PI * 2, d = this.r * dist * (0.6 + Math.random() * 0.6); return { x: this.cx + Math.cos(a) * d, y: this.cy + Math.sin(a) * d }; }

  private onEvent(e: GameEvent, pos?: { x: number; y: number }) {
    if (e.type === 'click') {
      const p = pos ?? { x: this.cx, y: this.cy };
      this.tweens.killTweensOf(this.core); this.core.setScale(0.9);
      this.tweens.add({ targets: this.core, scale: 1, duration: 160, ease: 'Back.out' });
      this.burst(p.x, p.y, e.combo >= 30 ? GOLD : PINK, 10 + Math.min(e.combo, 40));
      this.popup(p.x + Phaser.Math.Between(-20, 20), p.y - 20, `+${fmt(e.gold)}`, '#ffd34d', 18 + Math.min(e.combo / 10, 10));
      if (e.combo >= 2) {
        const m = e.combo >= 100 ? 2 : e.combo >= 30 ? 1.5 : e.combo >= 10 ? 1.2 : 1;
        this.comboText.setText(`${e.combo} COMBO${m > 1 ? `  ×${m}` : ''}`).setAlpha(1).setScale(1.25);
        this.tweens.add({ targets: this.comboText, scale: 1, duration: 150 });
      }
      if (e.milestone) { this.cameras.main.shake(150, 0.006); this.burst(this.cx, this.cy, GOLD, 60); this.popup(this.cx, this.cy + this.r + 30, `${e.milestone} COMBO!`, '#ff7ae6', 28); }
    } else if (e.type === 'hit') this.skillFx(e.skill, e.gold, e.boosted !== null);
    else if (e.type === 'buy' && e.skill !== 'click') {
      this.burst(this.cx, this.cy, SKILL[e.skill].color, 80); this.cameras.main.flash(200, 255, 255, 255, false);
      this.skillFx(e.skill, 0, false);
    } else if (e.type === 'buy') this.burst(this.cx, this.cy, PINK, 40);
    else if (e.type === 'overloadStart') {
      this.overload = true;
      const cam = this.cameras.main; cam.flash(400, 255, 80, 220); cam.shake(600, 0.015); cam.zoomTo(1.12, 400);
      this.glow.setTint(PINK);
      const t = this.add.text(this.cx, this.cy, 'DOPAMINE\nOVERLOAD', { fontFamily: 'system-ui, sans-serif', fontSize: '40px', fontStyle: '900', color: '#ffffff', align: 'center', stroke: '#ff4fd8', strokeThickness: 8 }).setOrigin(0.5).setScale(0.3);
      this.tweens.add({ targets: t, scale: 1.1, alpha: { from: 1, to: 0 }, duration: 1400, ease: 'Cubic.out', onComplete: () => t.destroy() });
      for (let i = 0; i < 6; i++) this.time.delayedCall(i * 120, () => { const p = this.around(1.6); this.burst(p.x, p.y, [PINK, GOLD, PURPLE][i % 3], 50); });
    } else if (e.type === 'overloadEnd') {
      this.overload = false; this.cameras.main.zoomTo(1, 400); this.glow.setTint(PURPLE);
    }
  }

  private skillFx(id: SkillId, gold: number, boosted: boolean) {
    const c = SKILL[id].color, cam = this.cameras.main;
    const label = () => gold > 0 && this.popup(this.cx + Phaser.Math.Between(-this.r, this.r), this.cy - this.r * 0.6, `+${fmt(gold)}`, SKILL[id].css, 15);
    if (id === 'fire') {
      const p = this.around(1.2); this.burst(p.x, p.y, c, 30); this.burst(p.x, p.y, GOLD, 10);
      const f = this.add.circle(p.x, p.y, 6, c, 0.9).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, radius: 46, alpha: 0, duration: 380, onComplete: () => f.destroy() });
      if (boosted) this.bolt(p.x, p.y - 160, p.x, p.y, 0xff9de9); // 플라즈마
    } else if (id === 'lightning') {
      const tx = this.cx + Phaser.Math.Between(-this.r, this.r) * 0.6;
      this.bolt(tx + Phaser.Math.Between(-80, 80), 0, tx, this.cy, c);
      if (boosted) this.bolt(this.cx - this.r * 2, this.cy, this.cx + this.r * 2, this.cy, 0x8ff3ff); // 초전도 연쇄
      this.burst(tx, this.cy, c, 16);
    } else if (id === 'ice') {
      const ring = this.add.circle(this.cx, this.cy, this.r, 0, 0).setStrokeStyle(4, c, 1);
      this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 700, ease: 'Cubic.out', onComplete: () => ring.destroy() });
      for (let i = 0; i < 6; i++) { const p = this.around(1.4); this.burst(p.x, p.y, c, 5); }
    } else if (id === 'dimension') {
      const p = this.around(1.1);
      const ring = this.add.circle(p.x, p.y, this.r * 1.2, 0, 0).setStrokeStyle(5, c, 1);
      this.tweens.add({ targets: ring, scale: 0.05, duration: 320, ease: 'Cubic.in', onComplete: () => {
        ring.destroy(); this.burst(p.x, p.y, c, 60); if (boosted) this.burst(p.x, p.y, 0xff5a36, 40); cam.shake(180, 0.008);
      } });
    } else {
      const beam = this.add.rectangle(this.cx, this.cy / 2, this.r * 0.8, this.cy + this.r, c, 0.55).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: beam, scaleX: 0.05, alpha: 0, duration: 650, ease: 'Cubic.in', onComplete: () => beam.destroy() });
      this.burst(this.cx, this.cy, c, 70);
    }
    label();
  }

  private bolt(x1: number, y1: number, x2: number, y2: number, color: number) {
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const seg = 8; g.lineStyle(3, color, 1); g.beginPath(); g.moveTo(x1, y1);
    for (let i = 1; i < seg; i++) g.lineTo(x1 + ((x2 - x1) * i) / seg + Phaser.Math.Between(-18, 18), y1 + ((y2 - y1) * i) / seg + Phaser.Math.Between(-10, 10));
    g.lineTo(x2, y2); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }
}

export function startPhaser(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO, parent, transparent: true,
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    scene: [CoreScene], audio: { noAudio: true }, banner: false,
  });
}
