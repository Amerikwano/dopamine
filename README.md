# DOPAMINE

클릭 · 성장 · 폭발. 네온 클리커 + 성장형 RPG (명세서 v1.0 기반 프로토타입).

- Game Core: `src/game/core/engine.ts` (근무 필드·수집·스킬·퇴근 PP·영구 트리, 순수 TS)
- 데이터: `src/data/content.ts` (오브·근무 스킬·영구 트리·최종 금액)
- 렌더링: `src/game/scene.ts` (Phaser 3)
- UI: `src/App.tsx` (React) · 상태: `src/store/gameStore.ts` (Zustand)
- 저장: `src/storage/adapter.ts` (StorageAdapter, 웹은 localStorage)

```bash
npm install
npm run dev
npx vitest run
SIM=1 npx vitest run balance   # 엔딩까지 걸리는 시간 시뮬레이션
npm run build
```
