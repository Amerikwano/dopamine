import { describe, expect, it } from 'vitest';
import { DEV_MONEY, buySess, buyTree, clockOut, newGame, power, ppFor, respec, restore, serialize, sessCost, setDev, startMoney, tick, undoClear } from './engine';

const swipe = (s: ReturnType<typeof newGame>, sec: number) => {
  for (let t = 0; t < sec; t += 0.1) { const o = s.field.objs[0]; tick(s, 0.1, o ? { down: true, x: o.x, y: o.y } : null); }
};

describe('근무', () => {
  it('시간 제한 없이 오브가 생기고, 문지르면 골드를 번다', () => {
    const s = newGame(0);
    tick(s, 0.1, null); expect(s.field.objs.length).toBeGreaterThan(0);
    swipe(s, 10); expect(s.sess.money).toBeGreaterThan(0); expect(s.sess.earned).toBe(s.stats.totalEarned);
    tick(s, 1, null); tick(s, 1, null); expect(s.field.objs.length).toBeLessThanOrEqual(power(s).maxObjs);
  });
  it('근무 트리는 골드로 사고, 부모를 찍어야 자식을 살 수 있다', () => {
    const s = newGame(0); s.sess.money = 1e6;
    expect(buySess(s, 'lightning')).toEqual([]);
    expect(buySess(s, 'swipe').length).toBe(1); expect(sessCost(s, 'swipe')).toBe(Math.ceil(3 * 8 * 1.27));
    expect(buySess(s, 'fire').length).toBe(1); expect(buySess(s, 'lightning').length).toBe(1);
  });
  it('새 오브: 분열 방울은 3개로 나뉘고, 행운의 별은 시간이 지나면 사라진다', () => {
    const s = newGame(0); s.sess.lv = { swipe: 1 };
    s.field.objs = [{ id: 900, kind: 'twin', x: 50, y: 70, hp: 1, max: 20, frozen: 0, poison: 0, pdps: 0, life: 0 }];
    s.field.spawn = -99; tick(s, 0.1, { x: 50, y: 70, down: true });
    expect(s.field.objs.filter((o) => o.kind === 'orb').length).toBe(3);
    s.field.objs = [{ id: 901, kind: 'star', x: 10, y: 10, hp: 25, max: 25, frozen: 0, poison: 0, pdps: 0, life: 3.5 }];
    const ev = [] as ReturnType<typeof tick>; for (let i = 0; i < 4; i++) { s.field.spawn = -99; ev.push(...tick(s, 1, null)); }
    expect(ev.some((e) => e.type === 'vanish')).toBe(true);
    expect(s.field.objs.some((o) => o.id === 901)).toBe(false);
  });
  it('엔딩 취소: 해방을 되돌리고 골드를 돌려받아 계속한다', () => {
    const s = newGame(0); s.clearedAt = 1; s.sess.lv.final = 1; s.sess.money = 5;
    undoClear(s);
    expect(s.clearedAt).toBeNull(); expect(s.sess.lv.final).toBe(0); expect(s.sess.money).toBe(5 + 3e14);
  });
  it('새 오브 2: 피버는 골드 ×2, 보물 상자는 보석을 쏟고, 도망 방울은 손가락을 피한다', () => {
    const s = newGame(0); s.sess.lv = { swipe: 1 }; s.field.spawn = -99;
    const mk = (id: number, kind: 'fever' | 'chest' | 'runner' | 'orb', x: number, hp = 1) => ({ id, kind, x, y: 70, hp, max: hp, frozen: 0, poison: 0, pdps: 0, life: 0 });
    s.field.objs = [mk(1, 'fever', 50)]; tick(s, 0.05, { x: 50, y: 70, down: true });
    expect(s.field.fever).toBeGreaterThan(4);
    s.field.objs = [mk(2, 'chest', 50)]; s.field.spawn = -99; tick(s, 0.05, { x: 50, y: 70, down: true });
    expect(s.field.objs.filter((o) => o.kind === 'crystal').length).toBe(3);
    s.field.objs = [mk(3, 'runner', 60, 1e9)]; s.field.spawn = -99; tick(s, 0.5, { x: 50, y: 70, down: true });
    expect(s.field.objs[0].x).toBeGreaterThan(60);
  });
  it('독: 묻은 오브는 몇 초 동안 계속 피해를 받는다', () => {
    const s = newGame(0); s.sess.lv = { poison: 5 };
    const ev = [];
    for (let i = 0; i < 16; i++) { s.field.objs.forEach((o) => (o.hp = o.max = 1e9)); ev.push(...tick(s, 0.1, null)); }
    const pe = ev.find((e) => e.type === 'poison');
    expect(pe).toBeTruthy();
    const o = s.field.objs.find((x) => pe!.type === 'poison' && pe!.ids.includes(x.id))!;
    const hp = o.hp; s.field.objs.forEach((x) => { if (x !== o) x.hp = x.max = 1e9; }); tick(s, 0.5, null);
    expect(o.hp).toBeLessThan(hp);
  });
  it('퇴근하면 PP를 받고 근무 스킬·골드가 초기화된다', () => {
    const s = newGame(0); s.sess.earned = 20000; s.sess.money = 5000; s.sess.lv.swipe = 5;
    const pp = clockOut(s);
    expect(pp).toBe(Math.floor((20000 / 600) ** 0.34)); expect(s.pp).toBe(pp); expect(s.sess.money).toBe(0); expect(s.sess.lv).toEqual({});
    expect(ppFor(s)).toBe(0);
  });
});

describe('영구 트리', () => {
  it('부모를 찍어야 자식을 살 수 있고, 초기화하면 PP를 모두 돌려받는다', () => {
    const s = newGame(0); s.pp = 100;
    expect(buyTree(s, 'v2')).toEqual([]);
    buyTree(s, 'v1'); buyTree(s, 'v1');
    expect(s.pp).toBe(100 - 1 - 2);
    expect(respec(s)).toBe(3); expect(s.pp).toBe(100); expect(s.tree).toEqual({ hub: 1 });
  });
  it('선행 학습·보물 지도: 근무를 시작할 때 레벨을 받는다', () => {
    const s = newGame(0); s.tree.head = 2; s.tree.rareStart = 2; s.tree.skillStart = 1;
    clockOut(s);
    expect(s.sess.lv).toMatchObject({ swipe: 6, value: 6, crystal: 1, gold: 1, fire: 2, lightning: 2 });
    expect(s.sess.lv.diamond).toBeUndefined();
  });
  it('개발자 모드: 골드 무한, 퇴근해도 근무 스킬 유지', () => {
    const s = newGame(0); setDev(s, true);
    buySess(s, 'swipe'); buySess(s, 'fire'); tick(s, 0.1, null);
    expect(s.sess.money).toBe(DEV_MONEY);
    clockOut(s); expect(s.sess.lv).toMatchObject({ swipe: 1, fire: 1 }); expect(s.pp).toBeGreaterThan(1e8);
    setDev(s, false); clockOut(s); expect(s.sess.lv).toEqual({});
  });
  it('출근 자금', () => { const s = newGame(0); s.tree.start = 2; expect(startMoney(s)).toBe(1000); clockOut(s); expect(s.sess.money).toBe(1000); });
  it('도파민 해방은 다른 노드도 필요하고, 300조로 사면 클리어', () => {
    const s = newGame(0); s.sess.money = 3e14;
    expect(buySess(s, 'final')).toEqual([]);
    for (const id of ['swipe', 'value', 'crystal', 'gold', 'diamond', 'divine', 'fire', 'lightning', 'poison', 'plasma', 'overload', 'ice', 'dimension'] as const) buySess(s, id);
    s.sess.money = 3e14 - 1; expect(buySess(s, 'final')).toEqual([]);
    s.sess.money = 3e14; expect(buySess(s, 'final').map((e) => e.type)).toEqual(['buy', 'clear']);
    expect(s.clearedAt).not.toBeNull(); expect(tick(s, 1, null)).toEqual([]);
  });
});

describe('저장', () => {
  it('필드는 저장하지 않고, 이상한 값은 걸러낸다', () => {
    const s = newGame(0); s.sess.lv.swipe = 999; s.tree.v1 = 3;
    const j = JSON.parse(JSON.stringify(serialize(s)));
    expect(j.field).toBeUndefined();
    const r = restore(j)!; expect(r.sess.lv.swipe).toBe(100); expect(r.tree.v1).toBe(3); expect(r.field.objs).toEqual([]);
    expect(restore({ version: 1 })).toBeNull();
  });
});
