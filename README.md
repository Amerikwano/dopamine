# DOPAMINE

클릭 · 성장 · 폭발. 네온 클리커 + 성장형 RPG (명세서 v1.0 기반 프로토타입).

- Game Core: `src/game/core/engine.ts` (경제·스킬·콤보·오버로드·오프라인 수익, 순수 TS)
- 데이터: `src/data/skills.ts` (스킬 5종·조합 3종·밸런스 값)
- 렌더링: `src/game/scene.ts` (Phaser 3)
- UI: `src/App.tsx` (React) · 상태: `src/store/gameStore.ts` (Zustand)
- 저장: `src/storage/adapter.ts` (StorageAdapter, 웹은 localStorage)

```bash
npm install
npm run dev
npx vitest run
npm run build
```
