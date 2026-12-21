import { describe, expect, it } from 'vitest';
import { buyClick, buySkill, claimOffline, click, comboActive, gps, newGame, offlineGold, restore, skillCost, startOverload, tick } from './engine';

describe('engine', () => {
  it('클릭하면 골드와 콤보가 오른다', () => {
    const s = newGame(0);
    click(s); click(s);
    expect(s.player.gold).toBe(2); expect(s.combo.count).toBe(2);
    tick(s, 1.1); expect(s.combo.count).toBe(0);
  });
  it('10콤보 보너스와 배율', () => {
    const s = newGame(0);
    for (let i = 0; i < 10; i++) click(s);
    expect(s.player.gold).toBeCloseTo(9 + 1.2 + 10);
  });
  it('스킬 비용은 1.18배씩 오른다', () => {
    const s = newGame(0); s.player.gold = 1e6;
    expect(skillCost(s, 'fire')).toBe(100);
    buySkill(s, 'fire'); expect(skillCost(s, 'fire')).toBe(118);
  });
  it('돈이 모자라면 못 산다, 최대 10레벨', () => {
    const s = newGame(0);
    expect(buySkill(s, 'fire')).toEqual([]); expect(buyClick(s)).toEqual([]);
    s.player.gold = 1e9; for (let i = 0; i < 15; i++) buySkill(s, 'fire');
    expect(s.skills.fire.level).toBe(10);
  });
  it('자동 공격이 골드를 벌고 조합이 켜진다', () => {
    const s = newGame(0); s.player.gold = 1e6;
    buySkill(s, 'fire'); const g0 = s.player.gold;
    tick(s, 1); expect(s.player.gold).toBeGreaterThan(g0);
    for (let i = 0; i < 3; i++) { buySkill(s, 'lightning'); if (i) buySkill(s, 'fire'); }
    expect(comboActive(s, 'plasma')).toBe(true);
    expect(gps(s)).toBeGreaterThan(0);
  });
  it('오버로드: 게이지 100에서 발동, 10초 뒤 종료', () => {
    const s = newGame(0);
    expect(startOverload(s)).toEqual([]);
    s.overload.gauge = 100; s.player.gold = 1e6; buySkill(s, 'fire');
    const ev = startOverload(s);
    expect(ev[0].type).toBe('overloadStart'); expect(s.overload.gauge).toBe(0);
    const before = s.player.gold; click(s); expect(s.player.gold - before).toBeGreaterThanOrEqual(5);
    let end = null; for (let i = 0; i < 11; i++) end = tick(s, 1).find((e) => e.type === 'overloadEnd') ?? end;
    expect(end).toBeTruthy(); expect(s.overload.active).toBe(0);
  });
  it('오프라인 수익은 8시간 상한, 시계 역행 0, 중복 수령 불가', () => {
    const s = newGame(0); s.player.gold = 1e6; buySkill(s, 'fire');
    const rate = gps(s);
    expect(offlineGold(s, 20 * 3600e3).gold).toBeCloseTo(rate * 8 * 3600);
    expect(offlineGold(s, -5000).gold).toBe(0);
    claimOffline(s, 3600e3); expect(offlineGold(s, 3600e3).gold).toBe(0);
  });
  it('저장 데이터 복원 검증', () => {
    expect(restore(null)).toBeNull(); expect(restore({ version: 1 })).toBeNull();
    const s = newGame(0); s.skills.fire.level = 99;
    expect(restore(JSON.parse(JSON.stringify(s)))!.skills.fire.level).toBe(10);
  });
});
