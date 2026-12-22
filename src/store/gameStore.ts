/** 게임 상태 공유(Zustand) + 단일 게임 루프 + 자동 저장. */
import { create } from 'zustand';
import type { SessId, TreeId } from '../data/content';
import { buySess, buyTree, clockOut, newGame, respec, setDev, undoClear, maxAll, restore, serialize, tick, type GameEvent, type GameState, type Pointer } from '../game/core/engine';
import { sfx } from '../game/sound';
import { webStorage as storage } from '../storage/adapter';

type Listener = (ev: GameEvent) => void;
const listeners = new Set<Listener>();
export const onGameEvent = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** 필드 위 손가락 위치 (Phaser가 쓰고 게임 루프가 읽는다) */
export const pointer: { cur: Pointer } = { cur: null };
/** 트리를 보는 동안 게임 일시정지 */
export const paused = { on: false };

export type Screen = 'tree' | 'work';
type Store = {
  game: GameState; rev: number; ready: boolean; screen: Screen;
  lastPP: number | null;
  init(): Promise<void>;
  go(s: Screen): void;
  buySess(id: SessId): void;
  buyTree(id: TreeId): void;
  clockOut(): void;
  respec(): number;
  closePP(): void;
  toggleDev(): void;
  undoClear(): void;
  maxAll(): void;
  setting<K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]): void;
  reset(): Promise<void>;
};

export const useGame = create<Store>((set, get) => {
  let lastHitSfx = 0;
  const emit = (evs: GameEvent[]) => {
    const st = get().game.settings, now = performance.now();
    for (const e of evs) {
      if (st.soundEnabled) {
        if (e.type === 'break') sfx.pop(e.kind);
        else if (e.type === 'hit' && now - lastHitSfx > 70) { lastHitSfx = now; sfx.rub(); }
        else if (e.type === 'fire' || e.type === 'lightning' || e.type === 'ice' || e.type === 'blackhole') sfx.skill(e.type);
        else if (e.type === 'poison') sfx.skill('poison');
        else if (e.type === 'buy') sfx.buy();
        else if (e.type === 'overloadStart' || e.type === 'clear' || e.type === 'fever') sfx.overload();
        else if (e.type === 'nova') sfx.skill('lightning');
      }
      if (st.vibrationEnabled && navigator.vibrate) {
        if (e.type === 'overloadStart' || e.type === 'clear') navigator.vibrate([60, 40, 120]);
        else if (e.type === 'break' && e.kind !== 'orb') navigator.vibrate(15);
      }
      listeners.forEach((l) => l(e));
    }
  };
  const save = () => { const g = get().game; g.metadata.updatedAt = Date.now(); void storage.save(serialize(g)); };
  const bump = () => set((st) => ({ rev: st.rev + 1 }));

  let last = 0, raf = 0, lastUi = 0;
  const loop = (t: number) => {
    const dt = last ? (t - last) / 1000 : 0; last = t;
    if (get().screen === 'work' && !paused.on) emit(tick(get().game, dt, pointer.cur));
    if (t - lastUi > 120) { lastUi = t; bump(); }
    raf = requestAnimationFrame(loop);
  };

  return {
    game: newGame(), rev: 0, ready: false, screen: 'tree', lastPP: null,
    async init() {
      const g = restore(await storage.load()) ?? newGame();
      // 근무 중이던 판이 있으면 바로 이어서
      set({ game: g, ready: true, screen: g.sess.time > 0 && !g.clearedAt ? 'work' : 'tree' });
      save();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      setInterval(save, 5000);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { cancelAnimationFrame(raf); save(); } else { last = 0; raf = requestAnimationFrame(loop); }
      });
      window.addEventListener('pagehide', save);
    },
    go(screen) { pointer.cur = null; set({ screen }); },
    buySess(id) { const ev = buySess(get().game, id); emit(ev); if (ev.length) { bump(); save(); } },
    buyTree(id) { const ev = buyTree(get().game, id); emit(ev); if (ev.length) { bump(); save(); } },
    clockOut() { const pp = clockOut(get().game); pointer.cur = null; set({ screen: 'tree', lastPP: pp }); save(); },
    respec() { const back = respec(get().game); save(); bump(); return back; },
    closePP() { set({ lastPP: null }); },
    maxAll() { maxAll(get().game); save(); bump(); },
    undoClear() { undoClear(get().game); save(); bump(); },
    toggleDev() { const g = get().game; setDev(g, !g.dev); save(); bump(); },
    setting(k, v) { get().game.settings[k] = v; save(); bump(); },
    async reset() { await storage.clear(); set({ game: newGame(), screen: 'tree', lastPP: null }); save(); },
  };
});
