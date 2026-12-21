/** 스킬·조합 정의 데이터. 밸런스 조정은 이 파일만 고친다. */
export type SkillId = 'fire' | 'lightning' | 'ice' | 'dimension' | 'divine';
export type Category = 'FIRE' | 'LIGHTNING' | 'ICE' | 'DIMENSION' | 'DIVINE';

export type SkillDef = {
  id: SkillId; name: string; category: Category; icon: string; color: number; css: string;
  baseCost: number; costMultiplier: number; maxLevel: number;
  interval: number;   // 자동 공격 주기(초)
  goldPerHit: number; // 레벨 1당 1회 타격 골드
  desc: string;
};

export const SKILLS: SkillDef[] = [
  { id: 'fire', name: '화염', category: 'FIRE', icon: '🔥', color: 0xff5a36, css: '#ff5a36', baseCost: 100, costMultiplier: 1.18, maxLevel: 10, interval: 2.5, goldPerHit: 6, desc: '코어 주변에 폭발을 일으켜요' },
  { id: 'lightning', name: '번개', category: 'LIGHTNING', icon: '⚡', color: 0x7cc8ff, css: '#7cc8ff', baseCost: 250, costMultiplier: 1.18, maxLevel: 10, interval: 1.2, goldPerHit: 7, desc: '빠르게 연속으로 내리쳐요' },
  { id: 'ice', name: '빙결', category: 'ICE', icon: '❄️', color: 0x8ff3ff, css: '#8ff3ff', baseCost: 500, costMultiplier: 1.18, maxLevel: 10, interval: 4, goldPerHit: 30, desc: '콤보가 끊기는 시간을 늦춰요 (레벨당 +0.1초)' },
  { id: 'dimension', name: '차원', category: 'DIMENSION', icon: '🌀', color: 0xb26bff, css: '#b26bff', baseCost: 1500, costMultiplier: 1.18, maxLevel: 10, interval: 6, goldPerHit: 160, desc: '공간을 찢어 큰 폭발을 만들어요' },
  { id: 'divine', name: '신성', category: 'DIVINE', icon: '✨', color: 0xffd34d, css: '#ffd34d', baseCost: 5000, costMultiplier: 1.18, maxLevel: 10, interval: 8, goldPerHit: 500, desc: '모든 골드 획득 +10% (레벨당)' },
];
export const SKILL: Record<SkillId, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, SkillDef>;

/** 레벨별로 해금되는 공격 방식 */
export const hitsAt = (level: number) => (level >= 10 ? 3 : level >= 5 ? 2 : 1);
export const UNLOCKS = [{ level: 5, text: '2연타 해금' }, { level: 10, text: '3연타 + 궁극 연출' }];

export type ComboId = 'plasma' | 'superconduct' | 'dimflame';
export type ComboDef = { id: ComboId; name: string; needs: [SkillId, SkillId]; level: number; desc: string };
export const COMBOS: ComboDef[] = [
  { id: 'plasma', name: '플라즈마 폭발', needs: ['fire', 'lightning'], level: 3, desc: '화염·번개 골드 ×1.5' },
  { id: 'superconduct', name: '초전도 연쇄', needs: ['ice', 'lightning'], level: 3, desc: '번개 공격 속도 ×1.6' },
  { id: 'dimflame', name: '차원 화염 폭풍', needs: ['dimension', 'fire'], level: 3, desc: '차원 골드 ×2' },
];

export const CONFIG = {
  clickBaseCost: 10, clickCostMultiplier: 1.15,
  comboWindow: 1.0,          // 초
  overloadDuration: 10, overloadGoldMult: 10, overloadClickMult: 5,
  offlineMaxSec: 8 * 3600,
};
