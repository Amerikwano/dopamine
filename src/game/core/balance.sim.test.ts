// 밸런스 시뮬레이션: SIM=1 npx vitest run balance  (평소 테스트에서는 건너뜀)
import { it } from 'vitest';
import { SESS, TREE } from '../../data/content';
import { buySess, buyTree, clockOut, fmt, newGame, ppFor, sessReqMet, sessCost, tick, treeCost, treeReqMet, type Pointer } from './engine';

import { appendFileSync } from 'fs';
const out: string[] = [];
it.skipIf(!process.env.SIM)('time to clear', () => {
  const s = newGame(0); const dt = 0.1; let t = 0; let ptr: Pointer = { down: true, x: 50, y: 70 };
  let lastLog = 0;
  while (!s.clearedAt && t < 6 * 3600) {
    // 사람처럼 화면을 지그재그로 쓸기 (초당 150, 가끔 손 뗌)
    const ph = (t * 150) % 200, row = Math.floor((t * 150) / 100) % 7;
    ptr = (t % 20) > 18 ? null : { down: true, x: ph < 100 ? ph : 200 - ph, y: 10 + row * 20 };
    tick(s, dt, ptr); t += dt;
    if (sessReqMet(s, 'final') && s.sess.money >= 3e14) buySess(s, 'final');
    // 가장 싼 근무 스킬 구매 (해방 자격이 있으면 1조 모을 때까지 큰 지출 자제)
    for (let k = 0; k < 20; k++) {
      const c = SESS.filter((d) => sessReqMet(s, d.id) && (s.sess.lv[d.id] ?? 0) < d.max).map((d) => ({ id: d.id, c: sessCost(s, d.id) })).sort((a, b) => a.c - b.c)[0];
      if (!c || (sessReqMet(s, 'final') && c.id !== 'final' && c.c > s.sess.money * 0.01) || !buySess(s, c.id).length) break;
    }
    // 퇴근: 이번 근무 PP가 지금까지 번 PP 이상이거나 10분 이상 근무
    if (ppFor(s) >= Math.max(3, s.stats.ppEarned) || (s.sess.time > 600 && ppFor(s) > 0)) {
      const pp = clockOut(s);
      for (let k = 0; k < 50; k++) {
        const c = TREE.filter((d) => treeReqMet(s, d.id) && (s.tree[d.id] ?? 0) < d.max && d.id !== 'hub').map((d) => ({ id: d.id, c: treeCost(s, d.id) })).sort((a, b) => a.c - b.c)[0];
        if (!c || !buyTree(s, c.id).length) break;
      }
      if (t - lastLog > 300 || s.tree.final) { lastLog = t; out.push(`${(t / 60).toFixed(1)}분 퇴근#${s.stats.clockOuts} +${pp}PP 최고 ${fmt(s.stats.bestSession)} 트리 ${Object.keys(s.tree).length}/${TREE.length}`); }
    }
  }
  out.push('CLEAR', s.clearedAt ? `${(t / 60).toFixed(1)}분` : '실패', '퇴근', s.stats.clockOuts, 'PP', s.stats.ppEarned);
  appendFileSync('/tmp/claude-0/sim.txt', out.join('\n') + '\n');
}, 600000);
