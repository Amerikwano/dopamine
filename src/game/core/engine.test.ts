import { describe, expect, it } from 'vitest';
import { buySess, buyTree, clockOut, newGame, power, ppFor, respec, restore, serialize, sessCost, startMoney, tick, treeReqMet } from './engine';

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
  it('근무 스킬은 골드로 사고, 트리 해금이 필요한 건 못 산다', () => {
    const s = newGame(0); s.sess.money = 1e6;
    expect(buySess(s, 'swipe').length).toBe(1); expect(sessCost(s, 'swipe')).toBe(Math.ceil(8 * 1.22));
    expect(buySess(s, 'fire')).toEqual([]);
    s.tree.fire = 1; expect(buySess(s, 'fire').length).toBe(1);
  });
  it('퇴근하면 PP를 받고 근무 스킬·골드가 초기화된다', () => {
    const s = newGame(0); s.sess.earned = 20000; s.sess.money = 5000; s.sess.lv.swipe = 5;
    const pp = clockOut(s);
    expect(pp).toBe(10); expect(s.pp).toBe(10); expect(s.sess.money).toBe(0); expect(s.sess.lv).toEqual({});
    expect(ppFor(s)).toBe(0);
  });
});

describe('영구 트리', () => {
  it('부모를 찍어야 자식을 살 수 있고, 초기화하면 PP를 모두 돌려받는다', () => {
    const s = newGame(0); s.pp = 100;
    expect(buyTree(s, 'crystal')).toEqual([]);
    buyTree(s, 'v1'); buyTree(s, 'v1'); buyTree(s, 'crystal');
    expect(s.pp).toBe(100 - 1 - 2 - 3);
    expect(respec(s)).toBe(6); expect(s.pp).toBe(100); expect(s.tree).toEqual({ hub: 1 });
  });
  it('출근 자금', () => { const s = newGame(0); s.tree.start = 2; expect(startMoney(s)).toBe(1000); clockOut(s); expect(s.sess.money).toBe(1000); });
  it('해방 자격은 다른 조건도 필요하고, 1조 스킬을 사면 클리어', () => {
    const s = newGame(0); s.pp = 1e9;
    for (const id of ['start', 'pp1', 'pp2'] as const) buyTree(s, id);
    expect(treeReqMet(s, 'final')).toBe(false);
    for (const id of ['v1', 'crystal', 'gold', 'diamond', 'v2', 'divine', 'd1', 'crit', 'd2', 'fire', 'ice', 'dimension', 'lightning', 'overload'] as const) buyTree(s, id);
    expect(buyTree(s, 'final').length).toBe(1);
    s.sess.money = 1e12 - 1; expect(buySess(s, 'final')).toEqual([]);
    s.sess.money = 1e12; expect(buySess(s, 'final').map((e) => e.type)).toEqual(['buy', 'clear']);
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
