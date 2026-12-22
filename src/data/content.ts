/** 콘텐츠 데이터: 오브 종류, 근무 중 스킬(골드), 영구 트리(PP). 밸런스는 이 파일에서 조정한다. */
export type Kind = 'orb' | 'crystal' | 'gold' | 'diamond';
export const KINDS: Record<Kind, { name: string; hp: number; value: number; r: number; color: number; css: string; gauge: number }> = {
  orb: { name: '도파민 오브', hp: 10, value: 2, r: 5, color: 0xff4fd8, css: '#ff4fd8', gauge: 1 },
  crystal: { name: '크리스탈', hp: 70, value: 12, r: 6, color: 0xb26bff, css: '#b26bff', gauge: 3 },
  gold: { name: '골드 코어', hp: 500, value: 150, r: 7, color: 0xffd34d, css: '#ffd34d', gauge: 6 },
  diamond: { name: '다이아', hp: 4000, value: 2500, r: 7.5, color: 0x8ff3ff, css: '#8ff3ff', gauge: 12 },
};
export const FIELD = { w: 100, h: 140 };
export const FINAL_COST = 1e12; // 도파민 해방: 1조 골드

/** 근무 중 스킬 (골드로 구매, 퇴근하면 초기화) */
export type SessId = 'swipe' | 'brush' | 'value' | 'spawn' | 'count' | 'rare' | 'fire' | 'lightning' | 'ice' | 'dimension' | 'divine' | 'final';
export type SessDef = { id: SessId; name: string; icon: string; css: string; base: number; growth: number; max: number; need?: TreeId; desc: string };
export const SESS: SessDef[] = [
  { id: 'swipe', name: '스와이프', icon: '👆', css: '#ff4fd8', base: 8, growth: 1.22, max: 100, desc: '문지르기 피해 +30%' },
  { id: 'value', name: '오브 가치', icon: '💗', css: '#ff7ae6', base: 15, growth: 1.25, max: 100, desc: '모든 골드 +20%, 10레벨마다 ×2' },
  { id: 'brush', name: '브러시', icon: '⭕', css: '#ffb3f0', base: 60, growth: 1.7, max: 12, desc: '문지르는 범위 +1' },
  { id: 'spawn', name: '생성 속도', icon: '🌱', css: '#7dffb0', base: 40, growth: 1.4, max: 30, desc: '오브가 15% 더 빨리 생겨요' },
  { id: 'count', name: '최대 개수', icon: '🫧', css: '#9fe7ff', base: 50, growth: 1.45, max: 24, desc: '화면 최대 오브 +1' },
  { id: 'rare', name: '희귀 출현', icon: '💎', css: '#8ff3ff', base: 400, growth: 1.5, max: 20, need: 'crystal', desc: '크리스탈·골드·다이아 출현 확률 증가' },
  { id: 'fire', name: '화염', icon: '🔥', css: '#ff5a36', base: 300, growth: 1.3, max: 50, need: 'fire', desc: '2초마다 폭발 (범위 피해)' },
  { id: 'lightning', name: '번개', icon: '⚡', css: '#7cc8ff', base: 2500, growth: 1.3, max: 50, need: 'lightning', desc: '1.2초마다 연쇄 번개' },
  { id: 'ice', name: '빙결', icon: '❄️', css: '#8ff3ff', base: 15000, growth: 1.32, max: 40, need: 'ice', desc: '4초마다 얼려서 받는 피해 증가' },
  { id: 'dimension', name: '차원', icon: '🌀', css: '#b26bff', base: 2e5, growth: 1.35, max: 40, need: 'dimension', desc: '6초마다 블랙홀이 빨아들여요' },
  { id: 'divine', name: '신성', icon: '✨', css: '#ffd34d', base: 3e6, growth: 1.4, max: 30, need: 'divine', desc: '모든 골드 +30%' },
  { id: 'final', name: '도파민 해방', icon: '🌈', css: '#ffffff', base: FINAL_COST, growth: 1, max: 1, need: 'final', desc: '이걸 사면 게임 클리어!' },
];
export const SESS_BY = Object.fromEntries(SESS.map((s) => [s.id, s])) as Record<SessId, SessDef>;

/** 영구 스킬 트리 (PP로 구매). x,y는 트리 격자 좌표, 중심 (0,0) = 근무 */
export type TreeId =
  | 'hub' | 'v1' | 'crystal' | 'gold' | 'diamond' | 'v2' | 'divine'
  | 'd1' | 'brush' | 'crit' | 'auto' | 'd2'
  | 'fire' | 'lightning' | 'plasma' | 'ice' | 'dimension' | 'overload' | 'overT'
  | 'start' | 'pp1' | 'discount' | 'pp2' | 'final' | 'infV' | 'infD';
export type TreeDef = { id: TreeId; name: string; icon: string; parent: TreeId | null; x: number; y: number; max: number; cost: number; growth: number; desc: string; also?: TreeId[] };
export const TREE: TreeDef[] = [
  { id: 'hub', name: '근무', icon: '🏢', parent: null, x: 0, y: 0, max: 1, cost: 0, growth: 1, desc: '모든 것의 시작' },
  // 오른쪽: 가치
  { id: 'v1', name: '가치 증폭', icon: '💗', parent: 'hub', x: 1.3, y: 0, max: 5, cost: 1, growth: 2, desc: '모든 골드 +50%' },
  { id: 'crystal', name: '크리스탈 해금', icon: '🔮', parent: 'v1', x: 2.4, y: -0.7, max: 1, cost: 3, growth: 1, desc: '크리스탈 등장 · 희귀 출현 스킬' },
  { id: 'gold', name: '골드 코어 해금', icon: '🪙', parent: 'crystal', x: 3.5, y: -1.3, max: 1, cost: 15, growth: 1, desc: '골드 코어 등장' },
  { id: 'diamond', name: '다이아 해금', icon: '💎', parent: 'gold', x: 4.6, y: -0.7, max: 1, cost: 80, growth: 1, desc: '다이아 등장' },
  { id: 'v2', name: '황금손', icon: '🤲', parent: 'v1', x: 2.4, y: 0.8, max: 5, cost: 20, growth: 2.5, desc: '모든 골드 ×2' },
  { id: 'divine', name: '신성 해금', icon: '✨', parent: 'v2', x: 3.6, y: 1.3, max: 1, cost: 300, growth: 1, desc: '근무 스킬 신성 해금' },
  // 위: 파괴력
  { id: 'd1', name: '손목 단련', icon: '💪', parent: 'hub', x: 0, y: -1.3, max: 5, cost: 1, growth: 2, desc: '문지르기 피해 +50%' },
  { id: 'brush', name: '넓은 손', icon: '🖐️', parent: 'd1', x: -0.9, y: -2.3, max: 3, cost: 5, growth: 2, desc: '브러시 범위 +2' },
  { id: 'crit', name: '크리티컬', icon: '💥', parent: 'd1', x: 0.9, y: -2.3, max: 5, cost: 8, growth: 2, desc: '8% 확률로 피해 ×3' },
  { id: 'auto', name: '자동 문지르기', icon: '🤖', parent: 'brush', x: -1.5, y: -3.4, max: 5, cost: 25, growth: 2.5, desc: '손을 떼도 자동 브러시가 문질러요 (피해 30%)' },
  { id: 'd2', name: '파괴 본능', icon: '😈', parent: 'crit', x: 1.5, y: -3.4, max: 5, cost: 100, growth: 3, desc: '모든 피해 ×2' },
  // 아래: 스킬
  { id: 'fire', name: '화염 해금', icon: '🔥', parent: 'hub', x: 0, y: 1.3, max: 1, cost: 4, growth: 1, desc: '근무 스킬 화염 해금' },
  { id: 'lightning', name: '번개 해금', icon: '⚡', parent: 'fire', x: 0.9, y: 2.3, max: 1, cost: 20, growth: 1, desc: '근무 스킬 번개 해금' },
  { id: 'ice', name: '빙결 해금', icon: '❄️', parent: 'fire', x: -0.9, y: 2.3, max: 1, cost: 40, growth: 1, desc: '근무 스킬 빙결 해금' },
  { id: 'plasma', name: '플라즈마 폭발', icon: '🌩️', parent: 'lightning', x: 1.8, y: 3.1, max: 1, cost: 120, growth: 1, desc: '화염 폭발마다 번개가 따라 쳐요' },
  { id: 'dimension', name: '차원 해금', icon: '🌀', parent: 'ice', x: -1.8, y: 3.1, max: 1, cost: 200, growth: 1, desc: '근무 스킬 차원 해금' },
  { id: 'overload', name: '오버로드', icon: '🚀', parent: 'lightning', x: 0.6, y: 3.6, max: 1, cost: 60, growth: 1, desc: '부술수록 게이지가 차고, 가득 차면 골드 ×5' },
  { id: 'overT', name: '오버로드 지속', icon: '⏱️', parent: 'overload', x: 0.6, y: 4.8, max: 5, cost: 100, growth: 2, desc: '오버로드 +2초' },
  // 끝없는 성장 (∞)
  { id: 'infV', name: '무한 가치', icon: '♾️', parent: 'divine', x: 4.8, y: 1.9, max: 300, cost: 1000, growth: 1.4, desc: '모든 골드 ×1.15 (곱연산)' },
  { id: 'infD', name: '무한 파괴', icon: '♾️', parent: 'd2', x: 2.4, y: -4.3, max: 300, cost: 1000, growth: 1.4, desc: '모든 피해 ×1.15 (곱연산)' },
  // 왼쪽: 경제
  { id: 'start', name: '출근 자금', icon: '💰', parent: 'hub', x: -1.3, y: 0, max: 5, cost: 2, growth: 3, desc: '근무 시작 골드 (레벨당 10배)' },
  { id: 'pp1', name: '퇴근 수당', icon: '🧾', parent: 'start', x: -2.4, y: -0.7, max: 10, cost: 3, growth: 1.8, desc: '퇴근 PP +25%' },
  { id: 'discount', name: '할인 카드', icon: '💳', parent: 'start', x: -2.4, y: 0.8, max: 5, cost: 10, growth: 2.2, desc: '근무 스킬 가격 -6%' },
  { id: 'pp2', name: '스톡옵션', icon: '📈', parent: 'pp1', x: -3.6, y: -1.2, max: 5, cost: 150, growth: 3, desc: '퇴근 PP ×1.5' },
  { id: 'final', name: '해방 자격', icon: '🌈', parent: 'pp2', x: -4.7, y: -0.4, max: 1, cost: 20000, growth: 1, also: ['diamond', 'divine', 'd2', 'dimension', 'overload'], desc: '근무 스킬 "도파민 해방"(1조 골드) 등장' },
];
export const TREE_BY = Object.fromEntries(TREE.map((t) => [t.id, t])) as Record<TreeId, TreeDef>;
