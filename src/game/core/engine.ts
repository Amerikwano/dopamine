/** Game Core: 근무(필드·문지르기·스킬)·퇴근(PP)·영구 트리 계산. 렌더링·UI와 분리된 순수 로직. */
import { FIELD, KINDS, SESS, SESS_BY, TREE, TREE_BY, type Kind, type SessId, type TreeId } from '../../data/content';

export const SAVE_VERSION = 2;
export type Obj = { id: number; kind: Kind; x: number; y: number; hp: number; max: number; frozen: number; poison: number; pdps: number; life: number; r?: number };
export type Field = {
  objs: Obj[]; nextId: number; spawn: number;
  timers: { fire: number; lightning: number; ice: number; dimension: number; poison: number };
  bh: { x: number; y: number; t: number } | null;
  auto: { x: number; y: number; tx: number; ty: number };
  gauge: number; over: number; fever: number;
};
export type GameState = {
  version: number;
  pp: number;                       // 보유 포인트
  tree: Partial<Record<TreeId, number>>;
  sess: { money: number; earned: number; time: number; lv: Partial<Record<SessId, number>> };
  stats: { clockOuts: number; totalEarned: number; bestSession: number; totalBroken: number; totalOverloads: number; playTime: number; ppEarned: number };
  clearedAt: number | null;
  dev: boolean;                     // 개발자 모드: 골드 무한, 퇴근해도 근무 스킬 유지
  settings: { soundEnabled: boolean; vibrationEnabled: boolean; quality: 'high' | 'low' };
  metadata: { createdAt: number; updatedAt: number };
  field: Field;                     // 저장하지 않음(로드 시 새로 생성)
};
export type Pointer = { down: boolean; x: number; y: number } | null;
export type GameEvent =
  | { type: 'hit'; id: number; x: number; y: number; crit: boolean }
  | { type: 'break'; kind: Kind; x: number; y: number; gold: number; r: number }
  | { type: 'fire'; x: number; y: number; r: number }
  | { type: 'lightning'; pts: { x: number; y: number }[] }
  | { type: 'ice' }
  | { type: 'vanish'; x: number; y: number }
  | { type: 'poison'; ids: number[] }
  | { type: 'blackhole'; x: number; y: number }
  | { type: 'overloadStart' } | { type: 'overloadEnd' }
  | { type: 'buy'; id: SessId | TreeId }
  | { type: 'clear' }
  | { type: 'fever' } | { type: 'nova'; x: number; y: number };

const newField = (): Field => ({ objs: [], nextId: 1, spawn: 0, timers: { fire: 0, lightning: 0, ice: 0, dimension: 0, poison: 0 }, bh: null, auto: { x: 50, y: 70, tx: 50, ty: 70 }, gauge: 0, over: 0, fever: 0 });

export function newGame(now = Date.now()): GameState {
  return {
    version: SAVE_VERSION, pp: 0, tree: { hub: 1 },
    sess: { money: 0, earned: 0, time: 0, lv: {} },
    stats: { clockOuts: 0, totalEarned: 0, bestSession: 0, totalBroken: 0, totalOverloads: 0, playTime: 0, ppEarned: 0 },
    clearedAt: null, dev: false,
    settings: { soundEnabled: true, vibrationEnabled: true, quality: 'high' },
    metadata: { createdAt: now, updatedAt: now },
    field: newField(),
  };
}

export const tl = (s: GameState, id: TreeId) => s.tree[id] ?? 0;
export const sl = (s: GameState, id: SessId) => s.sess.lv[id] ?? 0;

// ── 파생 수치 ──
export function power(s: GameState) {
  const rare = sl(s, 'rare');
  return {
    dps: 50 * (1 + 0.3 * sl(s, 'swipe')) * (1 + 0.5 * tl(s, 'd1')) * 2 ** tl(s, 'd2') * 1.15 ** tl(s, 'infD'),
    brush: 6 + sl(s, 'brush') + 2 * tl(s, 'brush'),
    crit: 0.08 * tl(s, 'crit'),
    value: (1 + 0.2 * sl(s, 'value')) * 1.5 ** Math.floor(sl(s, 'value') / 10) * (1 + 0.5 * tl(s, 'v1')) * 2 ** tl(s, 'v2') * (1 + 0.3 * sl(s, 'divine')) * 1.15 ** tl(s, 'infV'),
    spawnPerSec: 4 * (1 + 0.2 * sl(s, 'spawn')) * (1 + 3 * stage(s) ** 2), // 최종으로 갈수록 폭발적으로
    maxObjs: Math.round((16 + 2 * sl(s, 'count')) * (1 + 2.5 * stage(s))), // 후반엔 화면 가득
    chance: {
      crystal: sl(s, 'crystal') ? 0.04 + 0.02 * rare : 0,
      gold: sl(s, 'gold') ? 0.01 + 0.008 * rare : 0,
      diamond: sl(s, 'diamond') ? 0.002 + 0.003 * rare : 0,
      twin: 0.05,
      runner: 0.04,
      fever: sl(s, 'spawn') ? 0.008 : 0,
      rainbow: sl(s, 'lightning') ? 0.005 : 0,
      chest: sl(s, 'gold') ? 0.003 + 0.0005 * rare : 0,
      bomb: sl(s, 'fire') ? 0.03 : 0,
      star: rare ? 0.003 + 0.0005 * rare : 0,
      cosmic: sl(s, 'divine') ? 0.0005 + 0.0002 * rare : 0,
    },
    auto: 0.3 * tl(s, 'auto'),
    overDur: 6 + 2 * tl(s, 'overT'),
  };
}

export const sessCost = (s: GameState, id: SessId) => {
  const d = SESS_BY[id];
  return id === 'final' ? d.cost : Math.ceil(3 * d.cost * d.growth ** sl(s, id) * (1 - 0.06 * tl(s, 'discount')));
};
export const sessVisible = (s: GameState, id: SessId) => { const p = SESS_BY[id].parent; return !p || sl(s, p) > 0; };
export const sessReqMet = (s: GameState, id: SessId) => sessVisible(s, id) && (SESS_BY[id].also ?? []).every((a) => sl(s, a) > 0);
/** 퇴근 트리 버프로 받는 근무 시작 레벨 */
export function startLevels(s: GameState): GameState['sess']['lv'] {
  const lv: GameState['sess']['lv'] = {}, h = tl(s, 'head'), k = tl(s, 'skillStart'), r = tl(s, 'rareStart');
  if (h) { lv.swipe = 3 * h; lv.value = 3 * h; }
  if (k) { lv.swipe = Math.max(lv.swipe ?? 0, 1); lv.fire = 2 * k; lv.lightning = 2 * k; }
  if (r) { lv.swipe = Math.max(lv.swipe ?? 0, 1); lv.value = Math.max(lv.value ?? 0, 1); lv.crystal = 1; if (r >= 2) lv.gold = 1; if (r >= 3) lv.diamond = 1; }
  return lv;
}
export const DEV_MONEY = 1e30;
export const treeCost = (s: GameState, id: TreeId) => Math.ceil(TREE_BY[id].cost * TREE_BY[id].growth ** tl(s, id));
/** 트리 노드가 보이는지(부모를 1레벨 이상 찍음) / 살 수 있는 조건을 만족하는지 */
export const treeVisible = (s: GameState, id: TreeId) => { const p = TREE_BY[id].parent; return !p || tl(s, p) > 0; };
export const treeReqMet = (s: GameState, id: TreeId) => treeVisible(s, id) && (TREE_BY[id].also ?? []).every((a) => tl(s, a) > 0);
export const startMoney = (s: GameState) => (tl(s, 'start') ? 10 ** (tl(s, 'start') + 1) : 0);
/** 퇴근 시 받을 PP: (이번 근무 번 골드 / 200)^0.5 × 보너스 */
export const ppFor = (s: GameState) => Math.floor((s.sess.earned / 600) ** 0.34 * (1 + 0.25 * tl(s, 'pp1')) * 1.5 ** tl(s, 'pp2'));
export const goldPerSecEstimate = (s: GameState) => s.sess.time > 5 ? s.sess.earned / s.sess.time : 0;

// ── 행동 ──
/** 테스트용: 근무 트리(해방 제외)·퇴근 트리 전부 최대 레벨 */
export function maxAll(s: GameState) {
  for (const d of SESS) if (d.id !== 'final') s.sess.lv[d.id] = d.max;
  for (const d of TREE) s.tree[d.id] = d.max;
}

/** 엔딩 취소: 해방을 되돌리고 골드 환불, 계속 플레이 */
export function undoClear(s: GameState) {
  if (!s.clearedAt) return;
  s.clearedAt = null; s.sess.lv.final = 0;
  if (!s.dev) s.sess.money += sessCost(s, 'final');
}

export function buySess(s: GameState, id: SessId): GameEvent[] {
  const d = SESS_BY[id], c = sessCost(s, id);
  if (s.clearedAt || !sessReqMet(s, id) || sl(s, id) >= d.max || s.sess.money < c) return [];
  s.sess.money -= c; s.sess.lv[id] = sl(s, id) + 1;
  if (id === 'final') { s.clearedAt = Date.now(); return [{ type: 'buy', id }, { type: 'clear' }]; }
  return [{ type: 'buy', id }];
}
export function buyTree(s: GameState, id: TreeId): GameEvent[] {
  const d = TREE_BY[id], c = treeCost(s, id);
  if (id === 'hub' || !treeReqMet(s, id) || tl(s, id) >= d.max || s.pp < c) return [];
  s.pp -= c; s.tree[id] = tl(s, id) + 1;
  return [{ type: 'buy', id }];
}
/** 포인트 초기화: 쓴 PP를 모두 돌려받는다 */
export function respec(s: GameState) {
  let back = 0;
  for (const d of TREE) { if (d.id === 'hub') continue; for (let l = 0; l < tl(s, d.id); l++) back += Math.ceil(d.cost * d.growth ** l); }
  s.pp += back; s.tree = { hub: 1 };
  return back;
}
/** 개발자 모드 켜기/끄기 */
export function setDev(s: GameState, on: boolean) {
  s.dev = on;
  if (on) { s.sess.money = DEV_MONEY; s.pp = Math.max(s.pp, 1e9); }
  else s.sess.money = Math.min(s.sess.money, 1e6);
}
/** 퇴근: PP 지급, 근무 스킬·골드 초기화 */
export function clockOut(s: GameState) {
  const pp = ppFor(s);
  s.pp += pp; s.stats.ppEarned += pp; s.stats.clockOuts += 1;
  s.stats.bestSession = Math.max(s.stats.bestSession, s.sess.earned);
  s.sess = { money: s.dev ? DEV_MONEY : startMoney(s), earned: 0, time: 0, lv: s.dev ? s.sess.lv : startLevels(s) }; // 개발자 모드: 스킬 유지
  s.field = newField();
  return pp;
}

// ── 필드 ──
function pickKind(s: GameState): Kind {
  const c = power(s).chance, base = filler(s), rank: Kind[] = ['orb', 'crystal', 'gold', 'diamond'];
  let r = Math.random();
  for (const k of ['cosmic', 'diamond', 'star', 'chest', 'gold', 'rainbow', 'fever', 'crystal', 'runner', 'bomb', 'twin'] as const) {
    if (rank.includes(k) && rank.indexOf(k) <= rank.indexOf(base)) continue; // 기본보다 낮은 등급은 안 나옴
    if (r < c[k]) return k; r -= c[k];
  }
  return base;
}
/** 진행도 0~1: 퇴근할수록(스테이지가 올라갈수록) 커짐 */
/** 기본으로 깔리는 오브 */
export const filler = (_s: GameState): Kind => 'orb';
export const stage = (s: GameState) => Math.min(1, s.stats.clockOuts / 20);
/** 오브 크기: 기본 방울은 스테이지마다 작아지고, 희귀 오브는 크게 */
export function radius(s: GameState, kind: Kind) {
  // 진행도: 퇴근 횟수와 해금한 상위 오브 중 더 높은 쪽 (업그레이드하면 바로 반영)
  const tier = (sl(s, 'crystal') ? 1 : 0) + (sl(s, 'gold') ? 1 : 0) + (sl(s, 'diamond') ? 1 : 0) + (sl(s, 'divine') ? 1 : 0);
  const p = Math.max(stage(s), tier / 4);
  if (kind === 'orb') return 8.5 - 5.5 * p; // 기본 방울: 8.5 → 3
  if (kind === 'twin' || kind === 'runner' || kind === 'bomb' || kind === 'fever') return KINDS[kind].r * (1.4 - 0.85 * p); // 가치 낮은 오브
  if (kind === 'crystal') return KINDS[kind].r * (sl(s, 'diamond') ? 0.9 : 1.3);
  return KINDS[kind].r * 1.3;
}
export const R = (o: Obj) => o.r ?? KINDS[o.kind].r;
function spawnOne(s: GameState, force?: { kind: Kind; x: number; y: number }) {
  const f = s.field, kind = force?.kind ?? pickKind(s), k = { ...KINDS[kind], r: radius(s, force?.kind ?? kind) };
  let x = 50, y = 70;
  if (force) { f.objs.push({ id: f.nextId++, kind, x: force.x, y: force.y, hp: k.hp, max: k.hp, frozen: 0, poison: 0, pdps: 0, life: 0, r: k.r }); return; }
  let ok = false;
  for (let i = 0; i < 12 && !ok; i++) {
    x = k.r + 2 + Math.random() * (FIELD.w - 2 * (k.r + 2)); y = k.r + 2 + Math.random() * (FIELD.h - 2 * (k.r + 2));
    ok = f.objs.every((o) => Math.hypot(o.x - x, o.y - y) > (R(o) + k.r) * 0.7);
  }
  if (!ok) return; // 빈자리가 없으면 겹치지 않게 건너뜀
  f.objs.push({ id: f.nextId++, kind, x, y, hp: k.hp, max: k.hp, frozen: 0, poison: 0, pdps: 0, life: kind === 'star' ? 3.5 : 0, r: k.r });
}
function damage(s: GameState, o: Obj, dmg: number, ev: GameEvent[], crit = false) {
  if (o.hp <= 0) return;
  o.hp -= dmg * (o.frozen > 0 ? 1.5 + 0.05 * sl(s, 'ice') : 1);
  ev.push({ type: 'hit', id: o.id, x: o.x, y: o.y, crit });
  if (o.hp > 0) return;
  const f = s.field, k = KINDS[o.kind];
  const gold = k.value * power(s).value * (f.over > 0 ? 5 : 1) * (f.fever > 0 ? 2 : 1);
  s.sess.money += gold; s.sess.earned += gold; s.stats.totalEarned += gold; s.stats.totalBroken += 1;
  if (sl(s, 'overload') && f.over <= 0) {
    f.gauge = Math.min(100, f.gauge + k.gauge);
    if (f.gauge >= 100) { f.gauge = 0; f.over = power(s).overDur; s.stats.totalOverloads += 1; ev.push({ type: 'overloadStart' }); }
  }
  ev.push({ type: 'break', kind: o.kind, x: o.x, y: o.y, gold, r: R(o) });
  if (o.kind === 'twin') for (let i = 0; i < 3; i++) { // 분열: 작은 오브 3개
    const a = (Math.PI * 2 * i) / 3 + Math.random(), d = 7;
    spawnOne(s, { kind: 'orb', x: Math.min(FIELD.w - 6, Math.max(6, o.x + Math.cos(a) * d)), y: Math.min(FIELD.h - 6, Math.max(6, o.y + Math.sin(a) * d)) });
  }
  if (o.kind === 'fever') { f.fever = 5; ev.push({ type: 'fever' }); }
  if (o.kind === 'rainbow') { // 화면 전체 공격
    ev.push({ type: 'nova', x: o.x, y: o.y });
    for (const t of f.objs) if (t !== o && t.hp > 0) damage(s, t, power(s).dps * 0.3, ev);
  }
  if (o.kind === 'chest') { // 보석이 쏟아짐
    const loot: Kind[] = ['crystal', 'crystal', 'crystal', sl(s, 'diamond') ? 'diamond' : 'gold'];
    loot.forEach((kind, i) => { const a = (Math.PI * 2 * i) / loot.length, d = 10;
      spawnOne(s, { kind, x: Math.min(FIELD.w - 8, Math.max(8, o.x + Math.cos(a) * d)), y: Math.min(FIELD.h - 8, Math.max(8, o.y + Math.sin(a) * d)) }); });
  }
  if (o.kind === 'bomb') { // 폭발: 주변에 큰 피해
    ev.push({ type: 'fire', x: o.x, y: o.y, r: 18 });
    for (const t of near(f, o.x, o.y, 18)) damage(s, t, power(s).dps * 0.4, ev);
  }
}
const near = (f: Field, x: number, y: number, r: number) => f.objs.filter((o) => o.hp > 0 && Math.hypot(o.x - x, o.y - y) <= r + R(o));
const randomObj = (f: Field) => { const a = f.objs.filter((o) => o.hp > 0); return a[Math.floor(Math.random() * a.length)]; };

function brush(s: GameState, x: number, y: number, dmg: number, ev: GameEvent[]) {
  const p = power(s);
  for (const o of near(s.field, x, y, p.brush)) { const crit = Math.random() < p.crit; damage(s, o, dmg * (crit ? 3 : 1), ev, crit); }
}

/** 시간 기반 갱신 (dt 초, 최대 1초) */
export function tick(s: GameState, dtRaw: number, ptr: Pointer): GameEvent[] {
  const ev: GameEvent[] = [];
  if (s.clearedAt) return ev;
  const dt = Math.min(Math.max(dtRaw, 0), 1), f = s.field, p = power(s);
  if (s.dev) s.sess.money = DEV_MONEY;
  s.sess.time += dt; s.stats.playTime += dt;
  // 생성
  const cap = f.over > 0 ? p.maxObjs * 2 : p.maxObjs;
  f.spawn += dt * p.spawnPerSec * (f.over > 0 ? 3 : 1);
  if (f.objs.length === 0 && f.spawn < 1) f.spawn = Math.ceil(cap / 2); // 비면 한 번에 반쯤 채움
  while (f.spawn >= 1) { f.spawn -= 1; if (f.objs.length < cap) spawnOne(s); }
  if (f.spawn > 5) f.spawn = 5;
  // 문지르기 (손가락 + 자동 브러시)
  if (ptr?.down) brush(s, ptr.x, ptr.y, p.dps * dt, ev);
  if (p.auto > 0 && !ptr?.down) {
    const a = f.auto;
    if (Math.hypot(a.tx - a.x, a.ty - a.y) < 2) { const t = randomObj(f); if (t) { a.tx = t.x; a.ty = t.y; } }
    const d = Math.hypot(a.tx - a.x, a.ty - a.y) || 1, sp = Math.min(d, 60 * dt);
    a.x += ((a.tx - a.x) / d) * sp; a.y += ((a.ty - a.y) / d) * sp;
    brush(s, a.x, a.y, p.dps * p.auto * dt, ev);
  }
  // 자동 스킬
  const T = f.timers, lv = (id: SessId) => sl(s, id);
  if (lv('fire')) for (T.fire += dt; T.fire >= 2; T.fire -= 2) {
    const t = randomObj(f); if (!t) break;
    const r = 12 + lv('fire') * 0.2;
    ev.push({ type: 'fire', x: t.x, y: t.y, r });
    for (const o of near(f, t.x, t.y, r)) damage(s, o, p.dps * 0.6 * lv('fire'), ev);
    if (sl(s, 'plasma')) chain(s, t, 3, p.dps * 0.3 * lv('fire'), ev);
  }
  if (lv('lightning')) for (T.lightning += dt; T.lightning >= 1.2; T.lightning -= 1.2) {
    const t = randomObj(f); if (!t) break;
    chain(s, t, 2 + Math.floor(lv('lightning') / 5), p.dps * 0.5 * lv('lightning'), ev);
  }
  if (lv('ice')) for (T.ice += dt; T.ice >= 4; T.ice -= 4) { f.objs.forEach((o) => (o.frozen = 3)); ev.push({ type: 'ice' }); }
  if (lv('dimension')) for (T.dimension += dt; T.dimension >= 6; T.dimension -= 6) {
    f.bh = { x: 20 + Math.random() * 60, y: 30 + Math.random() * 80, t: 2.5 }; ev.push({ type: 'blackhole', x: f.bh.x, y: f.bh.y });
  }
  if (f.bh) {
    const b = f.bh;
    for (const o of near(f, b.x, b.y, 35)) {
      const d = Math.hypot(b.x - o.x, b.y - o.y) || 1, sp = Math.min(d, 25 * dt);
      o.x += ((b.x - o.x) / d) * sp; o.y += ((b.y - o.y) / d) * sp;
      damage(s, o, p.dps * 0.8 * lv('dimension') * dt, ev);
    }
    if ((b.t -= dt) <= 0) f.bh = null;
  }
  if (lv('poison')) for (T.poison += dt; T.poison >= 1.5; T.poison -= 1.5) {
    const pool = f.objs.filter((o) => o.hp > 0).sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(lv('poison') / 4));
    pool.forEach((o) => { o.poison = 4; o.pdps = p.dps * 0.35 * lv('poison'); });
    if (pool.length) ev.push({ type: 'poison', ids: pool.map((o) => o.id) });
  }
  for (const o of f.objs) if (o.poison > 0 && o.hp > 0) { o.poison -= dt; damage(s, o, o.pdps * dt, ev); }
  f.objs.forEach((o) => { if (o.frozen > 0) o.frozen -= dt; if (o.life > 0 && (o.life -= dt) <= 0) { o.hp = 0; ev.push({ type: 'vanish', x: o.x, y: o.y }); } });
  f.objs = f.objs.filter((o) => o.hp > 0);
  if (f.fever > 0) f.fever = Math.max(0, f.fever - dt);
  // 도망 방울: 손가락이 가까이 오면 반대로 달아남
  if (ptr?.down) for (const o of f.objs) if (o.kind === 'runner' && o.frozen <= 0) {
    const dx = o.x - ptr.x, dy = o.y - ptr.y, d = Math.hypot(dx, dy) || 1;
    if (d < 22) { const sp = 34 * dt; o.x = Math.min(FIELD.w - 5, Math.max(5, o.x + (dx / d) * sp)); o.y = Math.min(FIELD.h - 5, Math.max(5, o.y + (dy / d) * sp)); }
  }
  if (f.over > 0 && (f.over -= dt) <= 0) { f.over = 0; ev.push({ type: 'overloadEnd' }); }
  return ev;
}
function chain(s: GameState, from: Obj, n: number, dmg: number, ev: GameEvent[]) {
  const pts = [{ x: from.x, y: from.y }], hit = new Set<number>();
  let cur: Obj | undefined = from;
  for (let i = 0; i < n && cur; i++) {
    hit.add(cur.id); damage(s, cur, dmg, ev);
    const c: Obj = cur;
    cur = s.field.objs.filter((o) => o.hp > 0 && !hit.has(o.id)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    if (cur) pts.push({ x: cur.x, y: cur.y });
  }
  ev.push({ type: 'lightning', pts: [{ x: from.x, y: -10 }, ...pts] });
}

// ── 저장 ──
export function serialize(s: GameState) { const { field: _f, ...rest } = s; void _f; return rest; }
export function restore(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<GameState>;
  if (r.version !== SAVE_VERSION || typeof r.pp !== 'number' || !r.sess || !isFinite(r.sess.money)) return null;
  const b = newGame(r.metadata?.createdAt);
  const clampLv = <T extends string>(src: Partial<Record<T, number>> | undefined, defs: { id: T; max: number }[]) => {
    const o: Partial<Record<T, number>> = {};
    for (const d of defs) { const v = Math.floor(Number(src?.[d.id]) || 0); if (v > 0) o[d.id] = Math.min(d.max, v); }
    return o;
  };
  return {
    ...b, pp: Math.max(0, r.pp), clearedAt: r.clearedAt ?? null, dev: !!r.dev,
    tree: { ...clampLv(r.tree, TREE), hub: 1 },
    sess: { money: Math.max(0, r.sess.money), earned: Math.max(0, r.sess.earned || 0), time: r.sess.time || 0, lv: clampLv(r.sess.lv, SESS) },
    stats: { ...b.stats, ...r.stats }, settings: { ...b.settings, ...r.settings }, metadata: { ...b.metadata, ...r.metadata },
  };
}

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
export function fmt(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e;
  return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + UNITS[e];
}
/** 한국식 큰 금액: 1조 2,300억 */
export function won(n: number) {
  if (n >= 1e12) return `${Math.floor(n / 1e12).toLocaleString()}조`;
  if (n >= 1e8) return `${Math.floor(n / 1e8).toLocaleString()}억`;
  if (n >= 1e4) return `${Math.floor(n / 1e4).toLocaleString()}만`;
  return Math.floor(n).toLocaleString();
}
