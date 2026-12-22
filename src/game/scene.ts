/** Phaser 렌더링: 필드의 오브, 문지르기 궤적, 스킬 이펙트. 게임 규칙은 없다(Game Core 담당). */
import Phaser from 'phaser';
import { FIELD, KINDS, type Kind } from '../data/content';
import { R, fmt, type GameEvent } from './core/engine';
import { onGameEvent, pointer, useGame } from '../store/gameStore';

const PINK = 0xff4fd8, GOLD = 0xffd34d;

export class FieldScene extends Phaser.Scene {
  private popFrame = 0; private popCount = 0;
  private sprites = new Map<number, { img: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Graphics; flash: number }>();
  private trail: { x: number; y: number; t: number }[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private k = 1; private ox = 0; private oy = 0; private now = 0;
  private off?: () => void;

  constructor() { super('field'); }

  private shape(key: Kind) {
    const g = this.make.graphics({}, false), c = KINDS[key].color, S = 64, m = S / 2;
    for (let i = 30; i > 0; i -= 3) { g.fillStyle(c, 0.03 + (1 - i / 30) * 0.05); g.fillCircle(m, m, i + 2); }
    g.fillStyle(c, 1); g.lineStyle(3, 0xffffff, 0.85);
    if (key === 'orb') { g.fillCircle(m, m, 18); g.strokeCircle(m, m, 18); g.fillStyle(0xffffff, 0.8); g.fillCircle(m - 6, m - 6, 5); }
    else if (key === 'crystal') { const p = [m, 8, m + 16, m, m, S - 8, m - 16, m]; g.fillPoints(toPts(p), true); g.strokePoints(toPts(p), true); }
    else if (key === 'gold') { const p: number[] = []; for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i + Math.PI / 6; p.push(m + Math.cos(a) * 21, m + Math.sin(a) * 21); } g.fillPoints(toPts(p), true); g.strokePoints(toPts(p), true); g.fillStyle(0xfff3b0, 1); g.fillCircle(m, m, 8); }
    else if (key === 'twin') { g.fillCircle(m - 7, m + 2, 13); g.strokeCircle(m - 7, m + 2, 13); g.fillCircle(m + 9, m - 5, 11); g.strokeCircle(m + 9, m - 5, 11); g.fillStyle(0xffffff, 0.8); g.fillCircle(m - 11, m - 3, 4); g.fillCircle(m + 6, m - 9, 3); }
    else if (key === 'bomb') { g.fillStyle(0x2a1030, 1); g.fillCircle(m, m + 3, 17); g.lineStyle(3, c, 1); g.strokeCircle(m, m + 3, 17); g.fillStyle(c, 1); g.fillRect(m - 4, m - 18, 8, 6); g.lineStyle(3, 0xffd34d, 1); g.lineBetween(m, m - 18, m + 6, m - 25); g.fillStyle(0xffffff, 1); g.fillCircle(m + 7, m - 26, 3); g.fillStyle(c, 0.9); g.fillCircle(m - 6, m - 2, 4); }
    else if (key === 'star') { const p: number[] = []; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, r = i % 2 ? 9 : 22; p.push(m + Math.cos(a) * r, m + Math.sin(a) * r); } g.fillPoints(toPts(p), true); g.strokePoints(toPts(p), true); }
    else if (key === 'runner') { g.fillCircle(m, m + 2, 16); g.strokeCircle(m, m + 2, 16); g.fillStyle(0xffffff, 1); g.fillCircle(m - 6, m - 2, 5); g.fillCircle(m + 6, m - 2, 5); g.fillStyle(0x0b0620, 1); g.fillCircle(m - 4, m - 2, 2.5); g.fillCircle(m + 8, m - 2, 2.5); g.lineStyle(2, 0x0b0620, 1); g.lineBetween(m - 4, m + 9, m + 4, m + 9); }
    else if (key === 'fever') { g.fillCircle(m, m, 18); g.strokeCircle(m, m, 18); g.fillStyle(0xfff6e0, 1); g.fillCircle(m, m, 13); g.lineStyle(3, 0x0b0620, 1); g.lineBetween(m, m, m, m - 9); g.lineBetween(m, m, m + 7, m + 3); g.fillStyle(c, 1); g.fillRect(m - 5, m - 24, 10, 5); }
    else if (key === 'rainbow') { [0xff4f6a, 0xffa13a, 0xfff36b, 0x6bffb8, 0x6bb8ff, 0xb26bff].forEach((col, i) => { g.fillStyle(col, 1); g.fillCircle(m, m, 19 - i * 3); }); g.lineStyle(3, 0xffffff, 0.9); g.strokeCircle(m, m, 19); }
    else if (key === 'chest') { g.fillRect(m - 20, m - 8, 40, 24); g.strokeRect(m - 20, m - 8, 40, 24); g.fillStyle(0x8a5a2a, 1); g.fillRect(m - 20, m - 18, 40, 11); g.strokeRect(m - 20, m - 18, 40, 11); g.fillStyle(0xffd34d, 1); g.fillRect(m - 4, m - 10, 8, 10); g.lineStyle(2, 0xffd34d, 1); g.lineBetween(m - 20, m + 4, m + 20, m + 4); }
    else if (key === 'cosmic') { g.fillCircle(m, m, 16); g.strokeCircle(m, m, 16); g.fillStyle(0xff6bf0, 0.8); g.fillCircle(m + 5, m + 4, 6); g.fillStyle(0x7cf0ff, 0.8); g.fillCircle(m - 6, m - 5, 4); g.lineStyle(3, 0xffffff, 0.9); g.strokeEllipse(m, m, 58, 16); }
    else { const p = [m - 18, m - 6, m - 9, m - 16, m + 9, m - 16, m + 18, m - 6, m, m + 20]; g.fillPoints(toPts(p), true); g.strokePoints(toPts(p), true); g.lineStyle(2, 0xffffff, 0.6); g.lineBetween(m - 18, m - 6, m + 18, m - 6); }
    g.generateTexture(key, S, S); g.destroy();
  }

  create() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16); g.destroy();
    (Object.keys(KINDS) as Kind[]).forEach((k) => this.shape(k));
    this.fx = this.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
    this.sparks = this.add.particles(0, 0, 'dot', { lifespan: 550, speed: { min: 80, max: 320 }, scale: { start: 0.5, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(6);

    const layout = () => {
      const { width: w, height: h } = this.scale;
      this.k = Math.min(w / FIELD.w, h / FIELD.h); this.ox = (w - FIELD.w * this.k) / 2; this.oy = (h - FIELD.h * this.k) / 2;
    };
    layout(); this.scale.on('resize', layout);

    const toField = (p: Phaser.Input.Pointer) => ({ x: (p.x - this.ox) / this.k, y: (p.y - this.oy) / this.k });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { pointer.cur = { down: true, ...toField(p) }; this.trail.push({ x: p.x, y: p.y, t: this.now }); });
    // 클릭하지 않아도 마우스·손가락이 있는 위치의 오브를 수집한다
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown || !p.wasTouch) { pointer.cur = { down: true, ...toField(p) }; this.trail.push({ x: p.x, y: p.y, t: this.now }); } });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { if (p.wasTouch) pointer.cur = null; });
    const out = () => { pointer.cur = null; };
    this.input.on('pointerupoutside', out); this.input.on('gameout', out);

    this.off = onGameEvent((e) => this.onEvent(e));
    this.events.once('shutdown', () => { this.off?.(); pointer.cur = null; });
    this.events.once('destroy', () => { this.off?.(); pointer.cur = null; });
  }

  private X = (x: number) => this.ox + x * this.k;
  private Y = (y: number) => this.oy + y * this.k;
  private get low() { return useGame.getState().game.settings.quality === 'low'; }

  update(time: number) {
    this.now = time;
    const s = useGame.getState().game, f = s.field, seen = new Set<number>();
    // 오브 동기화
    for (const o of f.objs) {
      seen.add(o.id);
      let sp = this.sprites.get(o.id);
      const size = R(o) * 2.6 * this.k;
      if (!sp) {
        const img = this.add.image(this.X(o.x), this.Y(o.y), o.kind).setDisplaySize(size, size).setScale(0);
        this.tweens.add({ targets: img, scale: size / 64, duration: 220, ease: 'Back.out' });
        sp = { img, ring: this.add.graphics(), flash: 0 }; this.sprites.set(o.id, sp);
      }
      const { img, ring } = sp;
      img.setPosition(this.X(o.x), this.Y(o.y));
      const hit = time - sp.flash < 70;
      img.setTint(hit ? 0xffffff : o.poison > 0 ? 0x9dff8a : o.frozen > 0 ? 0xbff8ff : 0xffffff).setAlpha(hit ? 0.75 : 1);
      if (hit) img.setPosition(img.x + Phaser.Math.Between(-2, 2), img.y + Phaser.Math.Between(-2, 2));
      img.rotation += o.kind === 'orb' || o.kind === 'twin' || o.kind === 'runner' || o.kind === 'chest' || o.kind === 'fever' ? 0 : o.kind === 'star' ? 0.05 : 0.01;
      if (o.life > 0 && o.life < 1.2 && !hit) img.setAlpha(Math.floor(time / 90) % 2 ? 0.35 : 1); // 사라지기 직전 깜빡임
      ring.clear();
      if (o.hp < o.max) { // 체력 링
        ring.lineStyle(3, 0xffffff, 0.25); ring.strokeCircle(img.x, img.y, size * 0.48);
        ring.lineStyle(3, KINDS[o.kind].color, 1); ring.beginPath(); ring.arc(img.x, img.y, size * 0.48, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * o.hp) / o.max); ring.strokePath();
      }
      if (o.frozen > 0) { ring.lineStyle(2, 0x8ff3ff, 0.8); ring.strokeCircle(img.x, img.y, size * 0.56); }
      if (o.poison > 0) { // 독: 초록 방울이 보글보글
        ring.lineStyle(2, 0x5dff6a, 0.8); ring.strokeCircle(img.x, img.y, size * 0.6);
        if (Math.random() < 0.15) { const b = this.add.circle(img.x + Phaser.Math.Between(-8, 8), img.y, 2 + Math.random() * 3, 0x5dff6a, 0.8).setDepth(6); this.tweens.add({ targets: b, y: b.y - 26, alpha: 0, duration: 600, onComplete: () => b.destroy() }); }
      }
    }
    for (const [id, sp] of this.sprites) if (!seen.has(id)) { sp.img.destroy(); sp.ring.destroy(); this.sprites.delete(id); }

    // 문지르기 궤적 + 브러시
    this.fx.clear();
    this.trail = this.trail.filter((p) => time - p.t < 220);
    const brushR = (6 + (s.sess.lv.brush ?? 0) + 2 * (s.tree.brush ?? 0)) * this.k;
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1], b = this.trail[i], life = 1 - (time - b.t) / 220;
      this.fx.lineStyle(brushR * 1.2 * life, f.over > 0 ? GOLD : PINK, 0.35 * life); this.fx.lineBetween(a.x, a.y, b.x, b.y);
    }
    if (pointer.cur?.down) { this.fx.lineStyle(2, 0xffffff, 0.7); this.fx.strokeCircle(this.X(pointer.cur.x), this.Y(pointer.cur.y), brushR); }
    if ((s.tree.auto ?? 0) > 0 && !pointer.cur?.down) { // 자동 브러시
      this.fx.fillStyle(0x7cc8ff, 0.18); this.fx.fillCircle(this.X(f.auto.x), this.Y(f.auto.y), brushR * 0.8);
      this.fx.lineStyle(2, 0x7cc8ff, 0.7); this.fx.strokeCircle(this.X(f.auto.x), this.Y(f.auto.y), brushR * 0.8);
    }
    if (f.bh) { // 블랙홀
      const r = 35 * this.k, x = this.X(f.bh.x), y = this.Y(f.bh.y);
      for (let i = 0; i < 4; i++) { const a = time / 200 + (i * Math.PI) / 2; this.fx.lineStyle(3, 0xb26bff, 0.6); this.fx.beginPath(); this.fx.arc(x, y, r * (0.3 + i * 0.17), a, a + 2); this.fx.strokePath(); }
      this.fx.fillStyle(0x000000, 0.9); this.fx.fillCircle(x, y, 6 * this.k);
    }
  }

  private popup(x: number, y: number, text: string, color: string, size = 16) {
    const t = this.add.text(x, y, text, { fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, fontStyle: '800', color, stroke: '#0b0620', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 800, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
  private burst(x: number, y: number, color: number, n: number) { this.sparks.setParticleTint(color); this.sparks.explode(this.low ? Math.ceil(n / 3) : n, x, y); }

  /** 방울 터짐: 번쩍 + 충격파 링 2겹 + 방울 껍질 조각 + 반짝이 별 + 골드 팝업 */
  private pop(kind: Kind, fx: number, fy: number, gold: number, r: number) {
    // 한 프레임에 많이 터지면 가벼운 이펙트로 (후반 화면 가득일 때 끊김 방지)
    if (this.now !== this.popFrame) { this.popFrame = this.now; this.popCount = 0; }
    if (++this.popCount > 8 && kind === 'orb') { this.burst(this.X(fx), this.Y(fy), KINDS[kind].color, 6); return; }
    const k = KINDS[kind], x = this.X(fx), y = this.Y(fy), size = r * 2.6 * this.k, big = k.value >= 12;
    const ghost = this.add.image(x, y, kind).setDisplaySize(size, size).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    this.tweens.add({ targets: ghost, scale: ghost.scale * 1.8, alpha: 0, duration: 180, ease: 'Cubic.out', onComplete: () => ghost.destroy() });
    const flash = this.add.circle(x, y, size * 0.45, 0xffffff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    this.tweens.add({ targets: flash, scale: 0.1, alpha: 0, duration: 140, onComplete: () => flash.destroy() });
    [0, 90].forEach((delay, i) => {
      const ring = this.add.circle(x, y, size * 0.4, 0, 0).setStrokeStyle(i ? 2 : 4, i ? 0xffffff : k.color, 1).setDepth(6);
      this.tweens.add({ targets: ring, scale: big ? 3.2 : 2.2, alpha: 0, delay, duration: 380, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    });
    this.burst(x, y, k.color, big ? 46 : 22); this.burst(x, y, 0xffffff, big ? 16 : 8);
    if (!this.low) for (let i = 0; i < (big ? 8 : 4); i++) { // 반짝이 별
      const a = Math.random() * Math.PI * 2, d = size * (0.8 + Math.random() * 1.4);
      const st = this.add.star(x, y, 4, 2, 6, i % 2 ? GOLD : k.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(7);
      this.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, angle: 180, scale: { from: 1.2, to: 0 }, duration: 420 + Math.random() * 200, ease: 'Cubic.out', onComplete: () => st.destroy() });
    }
    if (big) { this.burst(x, y, GOLD, 24); const huge = kind === 'diamond' || kind === 'cosmic'; this.cameras.main.shake(huge ? 220 : 90, huge ? (kind === 'cosmic' ? 0.016 : 0.01) : 0.004);
      if (kind === 'cosmic') { this.cameras.main.flash(250, 150, 130, 255); [0xff6bf0, 0x7cf0ff, 0xffd34d].forEach((c, i) => { const r = this.add.circle(x, y, size * 0.4, 0, 0).setStrokeStyle(6, c, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(7); this.fade(r, { scale: 7, alpha: 0 }, 700, i * 110); }); this.popup(x, y - 30, '코스믹!', '#c9b8ff', 26); }
      if (kind === 'star') this.popup(x, y - 26, '행운!', '#fff36b', 20); }
    this.popup(x, y, `+${fmt(gold)}`, big ? k.css : '#ffd34d', big ? 22 : 16);
  }

  /** 잠깐 커졌다 사라지는 도형 */
  private fade<T extends Phaser.GameObjects.GameObject>(o: T, props: Record<string, unknown>, duration: number, delay = 0) {
    this.tweens.add({ targets: o, ...props, duration, delay, ease: 'Cubic.out', onComplete: () => o.destroy() }); return o;
  }
  private glow(x: number, y: number, r: number, color: number, a = 0.8) { return this.add.circle(x, y, r, color, a).setBlendMode(Phaser.BlendModes.ADD).setDepth(5); }

  /** 화염: 불기둥 폭발 + 화염 고리 3겹 + 불똥 + 연기 */
  private fireFx(x: number, y: number, r: number) {
    this.fade(this.glow(x, y, r * 0.3, 0xffffff, 0.95), { scale: 3, alpha: 0 }, 220);
    [0xffd24a, 0xff7a1a, 0xff2a3a].forEach((c, i) => this.fade(this.glow(x, y, r * 0.25, c, 0.7 - i * 0.15), { scale: (4 + i * 1.4), alpha: 0 }, 420 + i * 120, i * 50));
    const ring = this.add.circle(x, y, r * 0.3, 0, 0).setStrokeStyle(6, 0xffa13a, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    this.fade(ring, { scale: 4.2, alpha: 0 }, 520);
    if (!this.low) for (let i = 0; i < 14; i++) { // 불똥 기둥
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, d = r * (0.8 + Math.random() * 1.6);
      const f = this.glow(x, y, 3 + Math.random() * 5, i % 3 ? 0xff7a1a : 0xffe066, 1).setDepth(7);
      this.fade(f, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: 0, alpha: 0.2 }, 500 + Math.random() * 400);
    }
    for (let i = 0; i < 4; i++) { const sm = this.add.circle(x + Phaser.Math.Between(-12, 12), y, 8 + Math.random() * 8, 0x3a2040, 0.5).setDepth(3); this.fade(sm, { y: y - 50 - Math.random() * 40, scale: 2.5, alpha: 0 }, 900); }
    this.burst(x, y, 0xff5a36, 50); this.burst(x, y, 0xffd24a, 26);
    this.cameras.main.shake(120, 0.006);
  }

  /** 번개: 두꺼운 빛 줄기 + 가지 번개 + 맞은 곳 섬광 + 화면 번쩍 */
  private boltFx(pts: { x: number; y: number }[]) {
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(7);
    const path: { x: number; y: number }[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      for (let j = 1; j <= 6; j++) path.push({ x: a.x + ((b.x - a.x) * j) / 6 + (j < 6 ? Phaser.Math.Between(-14, 14) : 0), y: a.y + ((b.y - a.y) * j) / 6 + (j < 6 ? Phaser.Math.Between(-10, 10) : 0) });
    }
    const stroke = (w: number, c: number, al: number) => { g.lineStyle(w, c, al); g.beginPath(); g.moveTo(path[0].x, path[0].y); path.forEach((p) => g.lineTo(p.x, p.y)); g.strokePath(); };
    stroke(18, 0x3a7bff, 0.25); stroke(9, 0x7cc8ff, 0.6); stroke(3, 0xffffff, 1);
    if (!this.low) path.forEach((p, i) => { if (i % 3 || Math.random() < 0.4) return; // 가지
      g.lineStyle(2, 0xbfe6ff, 0.8); g.beginPath(); g.moveTo(p.x, p.y); let q = p;
      for (let k = 0; k < 3; k++) { q = { x: q.x + Phaser.Math.Between(-22, 22), y: q.y + Phaser.Math.Between(4, 18) }; g.lineTo(q.x, q.y); } g.strokePath();
    });
    this.tweens.add({ targets: g, alpha: { from: 1, to: 0 }, duration: 320, ease: 'Quad.in', onComplete: () => g.destroy() });
    pts.slice(1).forEach((p) => {
      this.fade(this.glow(p.x, p.y, 10, 0xffffff, 1), { scale: 3.5, alpha: 0 }, 260);
      const ring = this.add.circle(p.x, p.y, 8, 0, 0).setStrokeStyle(3, 0x9fdcff, 1).setDepth(6); this.fade(ring, { scale: 5, alpha: 0 }, 420);
      this.burst(p.x, p.y, 0x9fdcff, 22); this.burst(p.x, p.y, 0xffffff, 8);
    });
    this.cameras.main.flash(90, 160, 210, 255); this.cameras.main.shake(140, 0.007);
  }

  /** 빙결: 화면 서리 + 눈꽃 결정이 사방으로 퍼짐 + 얼음 파편 */
  private iceFx() {
    const { width: w, height: h } = this.scale;
    this.fade(this.add.rectangle(w / 2, h / 2, w, h, 0x8ff3ff, 0.35).setDepth(3), { alpha: 0 }, 900);
    const ring = this.add.circle(w / 2, h / 2, 20, 0, 0).setStrokeStyle(8, 0xcff9ff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    this.fade(ring, { scale: Math.max(w, h) / 18, alpha: 0 }, 700);
    const n = this.low ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const flake = this.add.star(x, y, 6, 3, 12 + Math.random() * 10, 0xdffcff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setScale(0.2);
      this.fade(flake, { scale: 1.3, angle: 90, alpha: 0 }, 800 + Math.random() * 400, Math.random() * 200);
    }
    this.sprites.forEach((sp) => { this.burst(sp.img.x, sp.img.y, 0xbff8ff, 10); });
    this.cameras.main.flash(160, 190, 250, 255);
  }

  /** 차원(블랙홀): 빨려드는 고리 + 보라 소용돌이 입자 + 화면 흔들림 */
  private holeFx(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const ring = this.add.circle(x, y, 90 * this.k / 4, 0, 0).setStrokeStyle(5 - i, i % 2 ? 0xffffff : 0xb26bff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setScale(3);
      this.fade(ring, { scale: 0.1, alpha: 0.2 }, 600, i * 160);
    }
    if (!this.low) for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, d = 40 * this.k + Math.random() * 30 * this.k;
      const pt = this.glow(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + Math.random() * 3, i % 2 ? 0xb26bff : 0xff4fd8, 1).setDepth(7);
      this.fade(pt, { x, y, scale: 0.2 }, 500 + Math.random() * 400);
    }
    this.fade(this.glow(x, y, 30 * this.k, 0x6a2bff, 0.5), { scale: 0.2, alpha: 0 }, 700);
    this.cameras.main.shake(300, 0.008);
  }

  private onEvent(e: GameEvent) {
    if (e.type === 'hit') { const sp = this.sprites.get(e.id); if (sp) sp.flash = this.now; if (e.crit && Math.random() < 0.3) this.popup(this.X(e.x), this.Y(e.y) - 14, '크리!', '#ffffff', 12); }
    else if (e.type === 'break') this.pop(e.kind, e.x, e.y, e.gold, e.r);
    else if (e.type === 'fire') this.fireFx(this.X(e.x), this.Y(e.y), e.r * this.k * 1.5);
    else if (e.type === 'lightning') this.boltFx(e.pts.map((p) => ({ x: this.X(p.x), y: this.Y(p.y) })));
    else if (e.type === 'fever') { const { width: w, height: h } = this.scale; this.cameras.main.flash(200, 255, 190, 60); this.popup(w / 2, h * 0.4, 'FEVER ×2!', '#ffb03a', 34);
      this.fade(this.add.rectangle(w / 2, h / 2, w, h, 0xffb03a, 0.2).setDepth(3), { alpha: 0 }, 800); }
    else if (e.type === 'nova') { const x = this.X(e.x), y = this.Y(e.y), { width: w, height: h } = this.scale;
      [0xff4f6a, 0xfff36b, 0x6bffb8, 0x6bb8ff, 0xb26bff].forEach((c, i) => { const r = this.add.circle(x, y, 14, 0, 0).setStrokeStyle(8, c, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(7); this.fade(r, { scale: Math.max(w, h) / 10, alpha: 0 }, 700, i * 70); });
      this.cameras.main.flash(150, 255, 200, 255); this.cameras.main.shake(200, 0.01); this.popup(x, y - 24, '무지개!', '#ff9ff0', 24); }
    else if (e.type === 'vanish') { const x = this.X(e.x), y = this.Y(e.y); this.burst(x, y, 0x8a7aa8, 10); this.popup(x, y, '놓쳤다…', '#a99cc8', 12); }
    else if (e.type === 'ice') this.iceFx();
    else if (e.type === 'blackhole') this.holeFx(this.X(e.x), this.Y(e.y));
    else if (e.type === 'overloadStart') {
      this.cameras.main.flash(500, 255, 80, 220); this.cameras.main.shake(600, 0.016);
      const { width: w, height: h } = this.scale;
      [0xff4fd8, 0xffd34d, 0x7cc8ff].forEach((c, i) => { const r = this.add.circle(w / 2, h / 2, 20, 0, 0).setStrokeStyle(10, c, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(7); this.fade(r, { scale: Math.max(w, h) / 14, alpha: 0 }, 800, i * 120); });
      this.popup(w / 2, h / 2, 'OVERLOAD!', '#ff9ff0', 40);
    }
  }
}
function toPts(a: number[]) { const p: Phaser.Math.Vector2[] = []; for (let i = 0; i < a.length; i += 2) p.push(new Phaser.Math.Vector2(a[i], a[i + 1])); return p; }

export function startPhaser(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO, parent, transparent: true,
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    scene: [FieldScene], audio: { noAudio: true }, banner: false, input: { activePointers: 1 },
  });
}
