/** Phaser 렌더링: 필드의 오브, 문지르기 궤적, 스킬 이펙트. 게임 규칙은 없다(Game Core 담당). */
import Phaser from 'phaser';
import { FIELD, KINDS, type Kind } from '../data/content';
import { fmt, type GameEvent } from './core/engine';
import { onGameEvent, pointer, useGame } from '../store/gameStore';

const PINK = 0xff4fd8, GOLD = 0xffd34d;

export class FieldScene extends Phaser.Scene {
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
      const size = KINDS[o.kind].r * 2.6 * this.k;
      if (!sp) {
        const img = this.add.image(this.X(o.x), this.Y(o.y), o.kind).setDisplaySize(size, size).setScale(0);
        this.tweens.add({ targets: img, scale: size / 64, duration: 220, ease: 'Back.out' });
        sp = { img, ring: this.add.graphics(), flash: 0 }; this.sprites.set(o.id, sp);
      }
      const { img, ring } = sp;
      img.setPosition(this.X(o.x), this.Y(o.y));
      const hit = time - sp.flash < 70;
      img.setTint(hit ? 0xffffff : o.frozen > 0 ? 0xbff8ff : 0xffffff).setAlpha(hit ? 0.75 : 1);
      if (hit) img.setPosition(img.x + Phaser.Math.Between(-2, 2), img.y + Phaser.Math.Between(-2, 2));
      img.rotation += o.kind === 'orb' ? 0 : 0.01;
      ring.clear();
      if (o.hp < o.max) { // 체력 링
        ring.lineStyle(3, 0xffffff, 0.25); ring.strokeCircle(img.x, img.y, size * 0.48);
        ring.lineStyle(3, KINDS[o.kind].color, 1); ring.beginPath(); ring.arc(img.x, img.y, size * 0.48, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * o.hp) / o.max); ring.strokePath();
      }
      if (o.frozen > 0) { ring.lineStyle(2, 0x8ff3ff, 0.8); ring.strokeCircle(img.x, img.y, size * 0.56); }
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

  private onEvent(e: GameEvent) {
    if (e.type === 'hit') { const sp = this.sprites.get(e.id); if (sp) sp.flash = this.now; if (e.crit && Math.random() < 0.3) this.popup(this.X(e.x), this.Y(e.y) - 14, '크리!', '#ffffff', 12); }
    else if (e.type === 'break') {
      const k = KINDS[e.kind], x = this.X(e.x), y = this.Y(e.y);
      this.burst(x, y, k.color, e.kind === 'orb' ? 14 : 40); if (e.kind !== 'orb') this.burst(x, y, GOLD, 20);
      this.popup(x, y, `+${fmt(e.gold)}`, e.kind === 'orb' ? '#ffd34d' : k.css, e.kind === 'orb' ? 15 : 20);
      if (e.kind === 'diamond') this.cameras.main.shake(160, 0.008);
    } else if (e.type === 'fire') {
      const x = this.X(e.x), y = this.Y(e.y), c = this.add.circle(x, y, 4, 0xff5a36, 0.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(4);
      this.tweens.add({ targets: c, radius: e.r * this.k, alpha: 0, duration: 380, onComplete: () => c.destroy() });
      this.burst(x, y, 0xff5a36, 26);
    } else if (e.type === 'lightning') {
      const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(7);
      g.lineStyle(3, 0x9fdcff, 1); g.beginPath(); g.moveTo(this.X(e.pts[0].x), this.Y(e.pts[0].y));
      for (let i = 1; i < e.pts.length; i++) {
        const a = e.pts[i - 1], b = e.pts[i];
        for (let j = 1; j <= 4; j++) g.lineTo(this.X(a.x + ((b.x - a.x) * j) / 4) + (j < 4 ? Phaser.Math.Between(-8, 8) : 0), this.Y(a.y + ((b.y - a.y) * j) / 4) + (j < 4 ? Phaser.Math.Between(-6, 6) : 0));
      }
      g.strokePath(); this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
    } else if (e.type === 'ice') {
      const { width: w, height: h } = this.scale, r = this.add.rectangle(w / 2, h / 2, w, h, 0x8ff3ff, 0.18).setDepth(3);
      this.tweens.add({ targets: r, alpha: 0, duration: 600, onComplete: () => r.destroy() });
    } else if (e.type === 'blackhole') this.cameras.main.shake(200, 0.006);
    else if (e.type === 'overloadStart') { this.cameras.main.flash(400, 255, 80, 220); this.cameras.main.shake(500, 0.012); }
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
