import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { useGame } from './store/gameStore';

// 아티팩트 재배포 시 진행 상태 유지
(window as unknown as { claude?: { hot?: { snapshot?: (f: () => unknown) => void } } }).claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify(useGame.getState().game)));

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

import { useGame as __g } from './store/gameStore';
if (import.meta.env.DEV) (window as unknown as { __store: typeof __g }).__store = __g;
