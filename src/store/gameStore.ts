/** 게임 상태 공유(Zustand) + 단일 게임 루프 + 자동 저장. */
import { create } from 'zustand';
import type { SkillId } from '../data/skills';
import { buyClick, buySkill, claimOffline, click, newGame, offlineGold, restore, startOverload, tick, type GameEvent, type GameState } from '../game/core/engine';
import { sfx } from '../game/sound';
import { webStorage as storage } from '../storage/adapter';

type Listener = (ev: GameEvent, pos?: { x: number; y: number }) => void;
const listeners = new Set<Listener>();
export const onGameEvent = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };

type Store = {
  game: GameState; rev: number; ready: boolean;
  offline: { sec: number; gold: number } | null;
  overloadResult: number | null;
  init(): Promise<void>;
  tap(pos?: { x: number; y: number }): void;
  buy(id: SkillId | 'click'): void;
  overload(): void;
  claim(): void;
  closeResult(): void;
  setting<K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]): void;
  reset(): Promise<void>;
};

export const useGame = create<Store>((set, get) => {
  const emit = (evs: GameEvent[], pos?: { x: number; y: number }) => {
    const s = get().game;
    for (const e of evs) {
      if (s.settings.soundEnabled) {
        if (e.type === 'click') { sfx.click(e.combo); if (e.milestone) sfx.milestone(); }
        else if (e.type === 'hit') sfx.skill(e.skill);
        else if (e.type === 'buy') sfx.buy();
        else if (e.type === 'overloadStart') sfx.overload();
      }
      if (s.settings.vibrationEnabled && navigator.vibrate) {
        if (e.type === 'overloadStart') navigator.vibrate([60, 40, 120]);
        else if (e.type === 'click' && e.milestone) navigator.vibrate(30);
      }
      if (e.type === 'overloadEnd') set({ overloadResult: e.earned });
      listeners.forEach((l) => l(e, pos));
    }
  };
  const save = () => { const g = get().game; g.metadata.updatedAt = g.metadata.lastPlayedAt = Date.now(); void storage.save(g); };
  const bump = () => set((st) => ({ rev: st.rev + 1 }));

  let last = 0, raf = 0, lastUi = 0, hiddenAt = 0;
  const loop = (t: number) => {
    const dt = last ? (t - last) / 1000 : 0; last = t;
    emit(tick(get().game, dt));
    if (t - lastUi > 100) { lastUi = t; bump(); }
    raf = requestAnimationFrame(loop);
  };

  return {
    game: newGame(), rev: 0, ready: false, offline: null, overloadResult: null,
    async init() {
      const g = restore(await storage.load()) ?? newGame();
      const off = offlineGold(g, Date.now());
      set({ game: g, ready: true, offline: off.gold >= 1 && off.sec >= 60 ? off : null });
      if (!(off.gold >= 1 && off.sec >= 60)) g.metadata.lastPlayedAt = Date.now();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      if (!get().offline) save();
      setInterval(() => { if (!get().offline) save(); }, 5000);
      // 백그라운드 진입 시 안전하게 정지·저장, 복귀 시 비운 시간만큼 오프라인 수익
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { hiddenAt = Date.now(); cancelAnimationFrame(raf); if (!get().offline) save(); }
        else {
          last = 0; raf = requestAnimationFrame(loop);
          const gm = get().game, off = offlineGold(gm, Date.now());
          if (hiddenAt && off.sec >= 60 && off.gold >= 1) set({ offline: off });
        }
      });
      window.addEventListener('pagehide', () => { if (!get().offline) save(); });
    },
    tap(pos) { emit(click(get().game), pos); },
    buy(id) { const g = get().game; const ev = id === 'click' ? buyClick(g) : buySkill(g, id); emit(ev); if (ev.length) { bump(); save(); } },
    overload() { emit(startOverload(get().game)); bump(); },
    claim() { claimOffline(get().game, Date.now(), get().offline?.gold ?? 0); set({ offline: null }); save(); bump(); },
    closeResult() { set({ overloadResult: null }); },
    setting(k, v) { get().game.settings[k] = v; save(); bump(); },
    async reset() { await storage.clear(); set({ game: newGame(), offline: null, overloadResult: null }); save(); bump(); },
  };
});
