/** Game Core: 경제·스킬·콤보·오버로드 계산. 렌더링(Phaser)·UI(React)와 분리된 순수 로직. */
import { COMBOS, CONFIG, SKILL, SKILLS, hitsAt, type ComboId, type SkillId } from '../../data/skills';

export const SAVE_VERSION = 1;
export type GameState = {
  version: number;
  player: { gold: number; dopamineShards: number; crystals: number; rebirthCount: number; clickLevel: number };
  stats: { totalClicks: number; totalGoldEarned: number; totalSkillsPurchased: number; totalOverloads: number; totalPlayTime: number; bestCombo: number };
  skills: Record<SkillId, { level: number; timer: number }>;
  combo: { count: number; timer: number };
  overload: { gauge: number; active: number; earned: number };
  settings: { soundEnabled: boolean; vibrationEnabled: boolean; quality: 'high' | 'low' };
  metadata: { createdAt: number; updatedAt: number; lastPlayedAt: number };
};

export type GameEvent =
  | { type: 'click'; gold: number; combo: number; milestone?: number }
  | { type: 'hit'; skill: SkillId; gold: number; boosted: ComboId | null }
  | { type: 'overloadStart' }
  | { type: 'overloadEnd'; earned: number }
  | { type: 'buy'; skill: SkillId | 'click'; level: number };

export function newGame(now = Date.now()): GameState {
  const skills = Object.fromEntries(SKILLS.map((s) => [s.id, { level: 0, timer: 0 }])) as GameState['skills'];
  return {
    version: SAVE_VERSION,
    player: { gold: 0, dopamineShards: 0, crystals: 0, rebirthCount: 0, clickLevel: 0 },
    stats: { totalClicks: 0, totalGoldEarned: 0, totalSkillsPurchased: 0, totalOverloads: 0, totalPlayTime: 0, bestCombo: 0 },
    skills, combo: { count: 0, timer: 0 }, overload: { gauge: 0, active: 0, earned: 0 },
    settings: { soundEnabled: true, vibrationEnabled: true, quality: 'high' },
    metadata: { createdAt: now, updatedAt: now, lastPlayedAt: now },
  };
}

// ── 공식 ──
export const playerLevel = (s: GameState) => 1 + Math.floor(Math.log2(1 + s.stats.totalGoldEarned / 50));
export const clickPower = (s: GameState) => { const l = s.player.clickLevel; return 1 + l + Math.floor((l * l) / 8); };
export const clickCost = (s: GameState) => Math.ceil(CONFIG.clickBaseCost * CONFIG.clickCostMultiplier ** s.player.clickLevel);
export const skillCost = (s: GameState, id: SkillId) => Math.ceil(SKILL[id].baseCost * SKILL[id].costMultiplier ** s.skills[id].level);
export const comboActive = (s: GameState, id: ComboId) => { const c = COMBOS.find((x) => x.id === id)!; return c.needs.every((n) => s.skills[n].level >= c.level); };
const divineMult = (s: GameState) => 1 + 0.1 * s.skills.divine.level;
export const comboMult = (count: number) => (count >= 100 ? 2 : count >= 30 ? 1.5 : count >= 10 ? 1.2 : 1);
export const comboWindow = (s: GameState) => CONFIG.comboWindow + 0.1 * s.skills.ice.level;

const interval = (s: GameState, id: SkillId) => SKILL[id].interval / (id === 'lightning' && comboActive(s, 'superconduct') ? 1.6 : 1);
function hitGold(s: GameState, id: SkillId): { gold: number; boosted: ComboId | null } {
  const lv = s.skills[id].level;
  let g = SKILL[id].goldPerHit * lv * hitsAt(lv);
  let boosted: ComboId | null = null;
  if ((id === 'fire' || id === 'lightning') && comboActive(s, 'plasma')) { g *= 1.5; boosted = 'plasma'; }
  if (id === 'dimension' && comboActive(s, 'dimflame')) { g *= 2; boosted = 'dimflame'; }
  if (id === 'lightning' && !boosted && comboActive(s, 'superconduct')) boosted = 'superconduct';
  return { gold: g * divineMult(s), boosted };
}
/** 초당 자동 획득량 (오버로드 제외) */
export const gps = (s: GameState) => SKILLS.reduce((a, d) => (s.skills[d.id].level ? a + hitGold(s, d.id).gold / interval(s, d.id) : a), 0);

function earn(s: GameState, g: number) {
  s.player.gold += g; s.stats.totalGoldEarned += g;
  if (s.overload.active > 0) s.overload.earned += g;
}
const addGauge = (s: GameState, v: number) => { if (s.overload.active <= 0) s.overload.gauge = Math.min(100, s.overload.gauge + v); };

// ── 행동 ──
export function click(s: GameState): GameEvent[] {
  s.combo.count += 1; s.combo.timer = comboWindow(s);
  s.stats.totalClicks += 1; s.stats.bestCombo = Math.max(s.stats.bestCombo, s.combo.count);
  const c = s.combo.count;
  // 클릭 골드 = (클릭 파워 + 초당 획득의 5%) × 콤보 × 신성 × 오버로드(클릭 배율만)
  let g = (clickPower(s) + gps(s) * 0.05) * comboMult(c) * divineMult(s) * (s.overload.active > 0 ? CONFIG.overloadClickMult : 1);
  const ev: GameEvent[] = [];
  const milestone = c === 10 || c === 30 || c === 50 || c === 100 || (c > 100 && c % 100 === 0) ? c : undefined;
  if (c === 10) g += clickPower(s) * 10; // 10콤보 보너스 골드
  earn(s, g);
  addGauge(s, c >= 50 ? 2 : 1);           // 50콤보부터 게이지 2배
  ev.push({ type: 'click', gold: g, combo: c, milestone });
  if (milestone && c >= 100) ev.push(...fireAll(s)); // 100콤보: 모든 스킬 즉시 발동
  return ev;
}

function fireAll(s: GameState): GameEvent[] {
  return SKILLS.filter((d) => s.skills[d.id].level > 0).map((d) => strike(s, d.id));
}
function strike(s: GameState, id: SkillId): GameEvent {
  const h = hitGold(s, id);
  const g = h.gold * (s.overload.active > 0 ? CONFIG.overloadGoldMult : 1);
  earn(s, g); addGauge(s, 0.5);
  return { type: 'hit', skill: id, gold: g, boosted: h.boosted };
}

export function buyClick(s: GameState): GameEvent[] {
  const c = clickCost(s);
  if (s.player.gold < c) return [];
  s.player.gold -= c; s.player.clickLevel += 1;
  return [{ type: 'buy', skill: 'click', level: s.player.clickLevel }];
}
export function buySkill(s: GameState, id: SkillId): GameEvent[] {
  const sk = s.skills[id], c = skillCost(s, id);
  if (sk.level >= SKILL[id].maxLevel || s.player.gold < c) return [];
  s.player.gold -= c; sk.level += 1; s.stats.totalSkillsPurchased += 1;
  if (sk.level === 1) sk.timer = SKILL[id].interval * 0.8; // 사자마자 곧 첫 발동
  return [{ type: 'buy', skill: id, level: sk.level }];
}
export function startOverload(s: GameState): GameEvent[] {
  if (s.overload.gauge < 100 || s.overload.active > 0) return [];
  s.overload.gauge = 0; s.overload.active = CONFIG.overloadDuration; s.overload.earned = 0; s.stats.totalOverloads += 1;
  return [{ type: 'overloadStart' }, ...fireAll(s)]; // 전체 스킬 동시 발동
}

/** 프레임과 무관한 시간 기반 갱신. dt는 초 단위, 1초로 제한(백그라운드 복귀 시 폭주 방지). */
export function tick(s: GameState, dtRaw: number): GameEvent[] {
  const dt = Math.min(Math.max(dtRaw, 0), 1);
  const ev: GameEvent[] = [];
  s.stats.totalPlayTime += dt;
  if (s.combo.count > 0 && (s.combo.timer -= dt) <= 0) s.combo.count = 0;
  const speed = s.overload.active > 0 ? 2 : 1;
  for (const d of SKILLS) {
    const sk = s.skills[d.id];
    if (!sk.level) continue;
    sk.timer += dt * speed;
    const iv = interval(s, d.id);
    for (let n = 0; sk.timer >= iv && n < 5; n++) { sk.timer -= iv; ev.push(strike(s, d.id)); }
    if (sk.timer >= iv) sk.timer = 0;
  }
  if (s.overload.active > 0 && (s.overload.active -= dt) <= 0) {
    s.overload.active = 0;
    ev.push({ type: 'overloadEnd', earned: s.overload.earned });
  }
  return ev;
}

/** 오프라인 수익: 마지막 플레이 이후 시간 × 초당 획득량 (최대 8시간). 시계를 되돌린 경우 0. */
export function offlineGold(s: GameState, now: number) {
  const sec = (now - s.metadata.lastPlayedAt) / 1000;
  if (!(sec > 0)) return { sec: 0, gold: 0 };
  const t = Math.min(sec, CONFIG.offlineMaxSec);
  return { sec: t, gold: gps(s) * t };
}
/** 받은 즉시 lastPlayedAt을 갱신해 중복 수령을 막는다. */
export function claimOffline(s: GameState, now: number, cap = Infinity) {
  const g = Math.min(offlineGold(s, now).gold, cap);
  if (g > 0) earn(s, g);
  s.metadata.lastPlayedAt = now;
  return g;
}

/** 저장 데이터 검증·마이그레이션. 이상하면 null */
export function restore(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<GameState>;
  if (r.version !== SAVE_VERSION || !r.player || !r.skills || typeof r.player.gold !== 'number' || !isFinite(r.player.gold)) return null;
  const base = newGame(r.metadata?.createdAt);
  const s: GameState = { ...base, ...r, player: { ...base.player, ...r.player }, stats: { ...base.stats, ...r.stats }, combo: { count: 0, timer: 0 },
    overload: { ...base.overload, ...r.overload, active: 0, earned: 0 }, settings: { ...base.settings, ...r.settings }, metadata: { ...base.metadata, ...r.metadata },
    skills: { ...base.skills } };
  for (const d of SKILLS) { const lv = Number(r.skills[d.id]?.level) || 0; s.skills[d.id] = { level: Math.max(0, Math.min(d.maxLevel, Math.floor(lv))), timer: 0 }; }
  return s;
}

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];
export function fmt(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3));
  const v = n / 1000 ** e;
  return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + UNITS[e];
}
