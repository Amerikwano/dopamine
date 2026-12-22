/** 콘텐츠 데이터: 오브 종류, 근무 트리(골드), 퇴근 트리(PP). 밸런스는 이 파일에서 조정한다. */
export type Kind = 'orb' | 'twin' | 'bomb' | 'runner' | 'fever' | 'rainbow' | 'crystal' | 'star' | 'chest' | 'gold' | 'diamond' | 'cosmic';
export const KINDS: Record<Kind, { name: string; hp: number; value: number; r: number; color: number; css: string; gauge: number }> = {
  orb: { name: '도파민 오브', hp: 10, value: 2, r: 5, color: 0xff4fd8, css: '#ff4fd8', gauge: 1 },
  twin: { name: '분열 방울', hp: 20, value: 3, r: 5.5, color: 0x4fe3ff, css: '#4fe3ff', gauge: 2 }, // 터지면 작은 오브 3개로 분열
  bomb: { name: '폭탄 오브', hp: 45, value: 6, r: 5.5, color: 0xff7a1a, css: '#ff7a1a', gauge: 2 }, // 터지면 주변 폭발
  runner: { name: '도망 방울', hp: 15, value: 4, r: 5, color: 0x6bffb8, css: '#6bffb8', gauge: 2 }, // 손가락을 피해 도망
  fever: { name: '피버 시계', hp: 40, value: 5, r: 6, color: 0xffb03a, css: '#ffb03a', gauge: 4 }, // 터지면 5초 동안 골드 ×2
  rainbow: { name: '무지개 오브', hp: 60, value: 20, r: 6, color: 0xff6b9d, css: '#ff6b9d', gauge: 5 }, // 터지면 화면 전체 공격
  crystal: { name: '크리스탈', hp: 70, value: 12, r: 6, color: 0xb26bff, css: '#b26bff', gauge: 3 },
  star: { name: '행운의 별', hp: 25, value: 120, r: 6, color: 0xfff36b, css: '#fff36b', gauge: 8 }, // 3.5초 뒤 사라짐
  chest: { name: '보물 상자', hp: 800, value: 50, r: 7.5, color: 0xc98a4a, css: '#e0a464', gauge: 6 }, // 터지면 보석이 쏟아짐
  gold: { name: '골드 코어', hp: 500, value: 150, r: 7, color: 0xffd34d, css: '#ffd34d', gauge: 6 },
  diamond: { name: '다이아', hp: 4000, value: 2500, r: 7.5, color: 0x8ff3ff, css: '#8ff3ff', gauge: 12 },
  cosmic: { name: '코스믹 오브', hp: 60000, value: 20000, r: 8.5, color: 0x7b6bff, css: '#9d8fff', gauge: 20 },
};
/** 등장 조건 안내 (도감용) */
export const KIND_HINT: Record<Kind, string> = { orb: '기본', twin: '기본 · 터지면 3개로 분열', runner: '기본 · 손가락을 피해 도망', fever: '생성 속도 해금 · 터지면 5초간 골드 ×2', rainbow: '번개 해금 · 터지면 화면 전체 공격', chest: '골드 코어 해금 · 터지면 보석이 쏟아짐', bomb: '화염 해금 · 터지면 주변 폭발', crystal: '크리스탈 해금', star: '희귀 출현 · 3.5초 뒤 사라짐', gold: '골드 코어 해금', diamond: '다이아 해금', cosmic: '신성 해금' };
export const FIELD = { w: 100, h: 140 };
export const FINAL_COST = 3e14; // 도파민 해방: 300조 골드

/** 트리 노드 공통 형태. x,y는 격자 좌표, 부모를 1레벨 이상 찍어야 보이고 살 수 있다. also는 추가 조건. */
export type NodeDef<T extends string> = { id: T; name: string; icon: string; parent: T | null; x: number; y: number; max: number; cost: number; growth: number; desc: string; also?: T[] };

/** 근무 트리 (근무 중 골드로 구매, 퇴근하면 초기화) */
export type SessId =
  | 'swipe' | 'brush' | 'count' | 'spawn'
  | 'value' | 'crystal' | 'rare' | 'gold' | 'diamond' | 'divine'
  | 'fire' | 'lightning' | 'ice' | 'poison' | 'plasma' | 'dimension' | 'overload'
  | 'final';
export const SESS: NodeDef<SessId>[] = [
  { id: 'swipe', name: '스와이프', icon: '👆', parent: null, x: 0, y: 0, max: 100, cost: 8, growth: 1.27, desc: '수집 피해 +30%' },
  // 위: 손
  { id: 'brush', name: '브러시', icon: '⭕', parent: 'swipe', x: 0, y: -1.3, max: 12, cost: 60, growth: 1.7, desc: '수집 범위 +1' },
  { id: 'count', name: '최대 개수', icon: '🫧', parent: 'brush', x: -0.9, y: -2.3, max: 24, cost: 50, growth: 1.45, desc: '화면 최대 오브 +2' },
  { id: 'spawn', name: '생성 속도', icon: '🌱', parent: 'brush', x: 0.9, y: -2.3, max: 30, cost: 40, growth: 1.4, desc: '오브가 20% 더 빨리 생겨요' },
  // 오른쪽: 가치
  { id: 'value', name: '오브 가치', icon: '💗', parent: 'swipe', x: 1.3, y: 0, max: 100, cost: 15, growth: 1.32, desc: '모든 골드 +20%, 10레벨마다 ×1.5' },
  { id: 'crystal', name: '크리스탈', icon: '🔮', parent: 'value', x: 2.4, y: -0.7, max: 1, cost: 200, growth: 1, desc: '크리스탈(골드 ×6) 등장' },
  { id: 'rare', name: '희귀 출현', icon: '🍀', parent: 'crystal', x: 3.3, y: -1.6, max: 20, cost: 400, growth: 1.5, desc: '크리스탈·골드·다이아·코스믹 확률 증가, 행운의 별 등장' },
  { id: 'gold', name: '골드 코어', icon: '🪙', parent: 'crystal', x: 3.6, y: -0.3, max: 1, cost: 5000, growth: 1, desc: '골드 코어(골드 ×75) 등장' },
  { id: 'diamond', name: '다이아', icon: '💎', parent: 'gold', x: 4.7, y: 0.3, max: 1, cost: 2e5, growth: 1, desc: '다이아(골드 ×1250) 등장' },
  { id: 'divine', name: '신성', icon: '✨', parent: 'diamond', x: 4.7, y: 1.6, max: 30, cost: 3e6, growth: 1.5, desc: '모든 골드 +30%, 코스믹 오브(골드 ×10000) 등장' },
  // 아래: 스킬
  { id: 'fire', name: '화염', icon: '🔥', parent: 'swipe', x: 0, y: 1.3, max: 50, cost: 300, growth: 1.38, desc: '2초마다 폭발 (범위 피해)' },
  { id: 'lightning', name: '번개', icon: '⚡', parent: 'fire', x: 0.9, y: 2.3, max: 50, cost: 2500, growth: 1.38, desc: '1.2초마다 연쇄 번개' },
  { id: 'ice', name: '빙결', icon: '❄️', parent: 'fire', x: -0.9, y: 2.3, max: 40, cost: 15000, growth: 1.4, desc: '4초마다 얼려서 받는 피해 증가' },
  { id: 'poison', name: '독', icon: '☠️', parent: 'fire', x: 0, y: 2.6, max: 40, cost: 6000, growth: 1.38, desc: '1.5초마다 오브에 독을 묻혀 4초 동안 계속 피해 (레벨마다 묻히는 수·피해 증가)' },
  { id: 'plasma', name: '플라즈마', icon: '🌩️', parent: 'lightning', x: 1.8, y: 3.1, max: 1, cost: 5e4, growth: 1, desc: '화염 폭발마다 번개가 따라 쳐요' },
  { id: 'overload', name: '오버로드', icon: '🚀', parent: 'lightning', x: 1.1, y: 3.8, max: 1, cost: 2e4, growth: 1, desc: '부술수록 게이지가 차고, 가득 차면 골드 ×5' },
  { id: 'dimension', name: '차원', icon: '🌀', parent: 'ice', x: -1.8, y: 3.1, max: 40, cost: 2e5, growth: 1.42, desc: '6초마다 블랙홀이 빨아들여요' },
  // 왼쪽: 최종 목표
  { id: 'final', name: '도파민 해방', icon: '🌈', parent: 'swipe', x: -1.6, y: 0, max: 1, cost: FINAL_COST, growth: 1, also: ['diamond', 'divine', 'plasma', 'poison', 'dimension', 'overload'], desc: '300조 골드! 사면 게임 클리어' },
];

/** 퇴근 트리 (PP로 구매, 영구). 근무를 시작할 때 받는 버프 */
export type TreeId =
  | 'hub' | 'v1' | 'v2' | 'infV'
  | 'd1' | 'brush' | 'crit' | 'auto' | 'd2' | 'infD'
  | 'start' | 'pp1' | 'discount' | 'pp2'
  | 'head' | 'skillStart' | 'rareStart' | 'overT';
export const TREE: NodeDef<TreeId>[] = [
  { id: 'hub', name: '출근', icon: '🏢', parent: null, x: 0, y: 0, max: 1, cost: 0, growth: 1, desc: '근무 시작' },
  // 오른쪽: 가치
  { id: 'v1', name: '가치 증폭', icon: '💗', parent: 'hub', x: 1.3, y: 0, max: 5, cost: 1, growth: 2, desc: '모든 골드 +50%' },
  { id: 'v2', name: '황금손', icon: '🤲', parent: 'v1', x: 2.4, y: 0.7, max: 5, cost: 20, growth: 2.5, desc: '모든 골드 ×2' },
  { id: 'infV', name: '무한 가치', icon: '♾️', parent: 'v2', x: 3.5, y: 0.2, max: 300, cost: 1000, growth: 1.4, desc: '모든 골드 ×1.15 (곱연산)' },
  // 위: 파괴력
  { id: 'd1', name: '손목 단련', icon: '💪', parent: 'hub', x: 0, y: -1.3, max: 5, cost: 1, growth: 2, desc: '수집 피해 +50%' },
  { id: 'brush', name: '넓은 손', icon: '🖐️', parent: 'd1', x: -0.9, y: -2.3, max: 3, cost: 5, growth: 2, desc: '수집 범위 +2' },
  { id: 'crit', name: '크리티컬', icon: '💥', parent: 'd1', x: 0.9, y: -2.3, max: 5, cost: 8, growth: 2, desc: '8% 확률로 피해 ×3' },
  { id: 'auto', name: '자동 수집', icon: '🤖', parent: 'brush', x: -1.5, y: -3.4, max: 5, cost: 25, growth: 2.5, desc: '손을 떼도 자동 브러시가 수집해요 (피해 30%)' },
  { id: 'd2', name: '파괴 본능', icon: '😈', parent: 'crit', x: 1.5, y: -3.4, max: 5, cost: 100, growth: 3, desc: '모든 피해 ×2' },
  { id: 'infD', name: '무한 파괴', icon: '♾️', parent: 'd2', x: 2.4, y: -4.3, max: 300, cost: 1000, growth: 1.4, desc: '모든 피해 ×1.15 (곱연산)' },
  // 왼쪽: 경제
  { id: 'start', name: '출근 자금', icon: '💰', parent: 'hub', x: -1.3, y: 0, max: 5, cost: 2, growth: 3, desc: '근무 시작 골드 (레벨당 10배)' },
  { id: 'pp1', name: '퇴근 수당', icon: '🧾', parent: 'start', x: -2.4, y: -0.7, max: 10, cost: 3, growth: 1.8, desc: '퇴근 PP +25%' },
  { id: 'discount', name: '할인 카드', icon: '💳', parent: 'start', x: -2.4, y: 0.8, max: 5, cost: 10, growth: 2.2, desc: '근무 트리 가격 -6%' },
  { id: 'pp2', name: '스톡옵션', icon: '📈', parent: 'pp1', x: -3.5, y: -1.2, max: 5, cost: 150, growth: 3, desc: '퇴근 PP ×1.5' },
  // 아래: 선행 학습 (근무 트리를 몇 레벨 찍은 채로 시작)
  { id: 'head', name: '선행 학습', icon: '📚', parent: 'hub', x: 0, y: 1.3, max: 5, cost: 3, growth: 2.5, desc: '스와이프·오브 가치 Lv+3 으로 시작' },
  { id: 'skillStart', name: '불씨 보관', icon: '🔥', parent: 'head', x: 0.9, y: 2.3, max: 5, cost: 30, growth: 2.5, desc: '화염·번개 Lv+2 로 시작' },
  { id: 'rareStart', name: '보물 지도', icon: '🗺️', parent: 'head', x: -0.9, y: 2.3, max: 3, cost: 40, growth: 4, desc: '크리스탈 → 골드 코어 → 다이아 순서로 해금된 채 시작' },
  { id: 'overT', name: '오버로드 지속', icon: '⏱️', parent: 'skillStart', x: 1.8, y: 3.2, max: 5, cost: 100, growth: 2, desc: '오버로드 +2초' },
];
export const SESS_BY = Object.fromEntries(SESS.map((s) => [s.id, s])) as Record<SessId, NodeDef<SessId>>;
export const TREE_BY = Object.fromEntries(TREE.map((t) => [t.id, t])) as Record<TreeId, NodeDef<TreeId>>;
