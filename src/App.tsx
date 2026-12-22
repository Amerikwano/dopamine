import { useEffect, useRef, useState } from 'react';
import { FINAL_COST, SESS, TREE, TREE_BY, type SessId, type TreeId } from './data/content';
import { fmt, goldPerSecEstimate, ppFor, sessAvailable, sessCost, sl, tl, treeCost, treeReqMet, treeVisible, won } from './game/core/engine';
import { startPhaser } from './game/scene';
import { useGame } from './store/gameStore';

export default function App() {
  const ready = useGame((s) => s.ready), screen = useGame((s) => s.screen);
  useEffect(() => { void useGame.getState().init(); }, []);
  if (!ready) return <div className="app" />;
  return (
    <div className="app">
      {screen === 'work' ? <Work /> : <TreeScreen />}
      <Modals />
    </div>
  );
}

// ───────── 근무 화면 ─────────
function Work() {
  useGame((s) => s.rev);
  const g = useGame.getState().game, over = g.field.over > 0;
  return (
    <div className={`work${over ? ' over' : ''}`}>
      <header className="hdr">
        <div className="grow"><div className="lbl">GOLD</div><div className="gold" data-testid="gold">{fmt(g.sess.money)}</div><div className="sub">{fmt(goldPerSecEstimate(g))}/초</div></div>
        <button className="out" onClick={() => useGame.getState().clockOut()} data-testid="clockout">퇴근<small>+{fmt(ppFor(g))} PP</small></button>
      </header>
      {tl(g, 'overload') > 0 && (
        <div className="gauge"><i style={{ width: `${over ? (g.field.over / (6 + 2 * tl(g, 'overT'))) * 100 : g.field.gauge}%` }} className={over ? 'act' : ''} /><span>{over ? `OVERLOAD ${g.field.over.toFixed(1)}초 · 골드 ×5` : '오버로드'}</span></div>
      )}
      <Stage />
      <SessPanel />
    </div>
  );
}

function Stage() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const game = startPhaser(ref.current!); return () => game.destroy(true); }, []);
  return <div className="stage" ref={ref} data-testid="stage" />;
}

function SessPanel() {
  const g = useGame.getState().game, buy0 = useGame.getState().buySess;
  const [hint, setHint] = useState<SessId>('swipe');
  const buy = (id: SessId) => { setHint(id); buy0(id); };
  const list = SESS.filter((d) => d.id !== 'final' && sessAvailable(g, d.id));
  const finalOn = sessAvailable(g, 'final');
  return (
    <div className="sess">
      {finalOn && (
        <button className="final" disabled={g.sess.money < FINAL_COST} onClick={() => buy('final')} data-testid="sess-final">
          <b>🌈 도파민 해방</b><span>{won(Math.min(g.sess.money, FINAL_COST))} / 1조</span>
          <i style={{ width: `${Math.min(100, (g.sess.money / FINAL_COST) * 100)}%` }} />
        </button>
      )}
      <p className="hint"><b>{SESS.find((d) => d.id === hint)!.name}</b> {SESS.find((d) => d.id === hint)!.desc}</p>
      <div className="grid">
        {list.map((d) => {
          const lv = sl(g, d.id), c = sessCost(g, d.id), max = lv >= d.max;
          return (
            <button key={d.id} className="sk" style={{ ['--c' as string]: d.css }} disabled={max} aria-disabled={g.sess.money < c} onClick={() => (g.sess.money >= c ? buy(d.id as SessId) : setHint(d.id as SessId))} data-testid={`sess-${d.id}`}>
              <span className="ic">{d.icon}</span>
              <span className="nm">{d.name}</span>
              <span className="lv">Lv {lv}{max ? ' MAX' : ''}</span>
              <span className="co">{max ? '-' : fmt(c)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ───────── 영구 트리 화면 ─────────
const U = 84; // 격자 1칸 = 84px
function TreeScreen() {
  useGame((s) => s.rev);
  const g = useGame.getState().game;
  const [sel, setSel] = useState<TreeId | null>(null);
  const fitZ = Math.min(1, window.innerWidth / 620);
  const [view, setView] = useState({ x: 0, y: 0, z: fitZ });
  const [respecAsk, setRespecAsk] = useState(false);
  const [settings, setSettings] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const nodes = TREE.filter((d) => treeVisible(g, d.id));
  const can = (id: TreeId) => id !== 'hub' && treeReqMet(g, id) && tl(g, id) < TREE_BY[id].max && g.pp >= treeCost(g, id);

  return (
    <div className="tree">
      <header className="hdr">
        <div className="grow"><div className="lbl">포인트</div><div className="pp" data-testid="pp">{fmt(g.pp)} PP</div>
          <div className="sub">퇴근 {g.stats.clockOuts}회 · 최고 근무 {fmt(g.stats.bestSession)}</div></div>
        <button className="icon" onClick={() => setSettings(true)} aria-label="설정">⚙️</button>
      </header>
      <div className="map" data-testid="tree-map"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true; if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy })); }}
        onPointerUp={() => { setTimeout(() => (drag.current = null)); }}
        onPointerLeave={() => (drag.current = null)}
        onWheel={(e) => setView((v) => ({ ...v, z: Math.min(1.6, Math.max(0.5, v.z - e.deltaY * 0.001)) }))}>
        <div className="world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          <svg className="lines" width="1" height="1">
            {nodes.filter((d) => d.parent).map((d) => {
              const p = TREE_BY[d.parent!], on = tl(g, d.id) > 0;
              return <line key={d.id} x1={p.x * U} y1={p.y * U} x2={d.x * U} y2={d.y * U} className={on ? 'on' : ''} />;
            })}
          </svg>
          {nodes.map((d) => {
            const lv = tl(g, d.id), max = lv >= d.max;
            return (
              <button key={d.id} className={`node${lv ? ' owned' : ''}${max ? ' max' : ''}${can(d.id) ? ' can' : ''}${d.id === 'hub' ? ' hub' : ''}${sel === d.id ? ' sel' : ''}`}
                style={{ left: d.x * U, top: d.y * U }} data-testid={`node-${d.id}`}
                onClick={() => { if (drag.current?.moved) return; if (d.id === 'hub') useGame.getState().go('work'); else setSel(d.id); }}>
                <span>{d.icon}</span>{d.id !== 'hub' && d.max > 1 && <em>{lv}/{d.max > 99 ? '∞' : d.max}</em>}
              </button>
            );
          })}
        </div>
        <div className="zoom"><button onClick={() => setView((v) => ({ ...v, z: Math.min(1.6, v.z + 0.15) }))}>＋</button><button onClick={() => setView((v) => ({ ...v, z: Math.max(0.5, v.z - 0.15) }))}>－</button><button onClick={() => setView({ x: 0, y: 0, z: fitZ })}>◎</button></div>
      </div>
      {sel ? <NodeSheet id={sel} onClose={() => setSel(null)} /> : (
        <div className="actions">
          {respecAsk
            ? <><button className="ghost" onClick={() => { useGame.getState().respec(); setRespecAsk(false); }} data-testid="respec-ok">정말 초기화 (PP 전부 환불)</button><button className="ghost" onClick={() => setRespecAsk(false)}>취소</button></>
            : <button className="ghost" onClick={() => setRespecAsk(true)} data-testid="respec">포인트 초기화</button>}
          <button className="start" onClick={() => useGame.getState().go('work')} data-testid="start">{g.sess.time > 0 ? '근무 계속' : '근무 시작'}</button>
        </div>
      )}
      {settings && <Settings onClose={() => setSettings(false)} />}
    </div>
  );
}

function NodeSheet({ id, onClose }: { id: TreeId; onClose: () => void }) {
  useGame((s) => s.rev);
  const g = useGame.getState().game, d = TREE_BY[id], lv = tl(g, id), max = lv >= d.max, c = treeCost(g, id);
  const missing = (d.also ?? []).filter((a) => tl(g, a) === 0);
  return (
    <div className="sheet" data-testid="sheet">
      <div className="sh-top"><span className="big-ic">{d.icon}</span><div className="grow"><b>{d.name}</b><div className="sub">Lv {lv} / {d.max > 99 ? '∞' : d.max}</div></div><button className="icon" onClick={onClose} aria-label="닫기">✕</button></div>
      <p>{d.desc}</p>
      {missing.length > 0 && <p className="warn">필요: {missing.map((m) => TREE_BY[m].name).join(', ')}</p>}
      <button className="buy" disabled={max || !treeReqMet(g, id) || g.pp < c} onClick={() => useGame.getState().buyTree(id)} data-testid="buy-node">
        {max ? '최대 레벨' : `${fmt(c)} PP로 구매`}
      </button>
    </div>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  useGame((s) => s.rev);
  const { game: g, setting, reset } = useGame.getState();
  const [ask, setAsk] = useState(false);
  const row = (label: string, on: boolean, f: () => void) => <div className="row"><span>{label}</span><button className={`tg${on ? ' on' : ''}`} onClick={f}>{on ? '켜짐' : '꺼짐'}</button></div>;
  return (
    <div className="modal" onClick={onClose}><div className="box left" onClick={(e) => e.stopPropagation()}>
      <h3>설정</h3>
      {row('효과음', g.settings.soundEnabled, () => setting('soundEnabled', !g.settings.soundEnabled))}
      {row('진동', g.settings.vibrationEnabled, () => setting('vibrationEnabled', !g.settings.vibrationEnabled))}
      {row('고화질 이펙트', g.settings.quality === 'high', () => setting('quality', g.settings.quality === 'high' ? 'low' : 'high'))}
      <div className="row"><span>클라우드 동기화</span><small>준비 중</small></div>
      <p className="sub">누적 골드 {fmt(g.stats.totalEarned)} · 부순 오브 {fmt(g.stats.totalBroken)} · 플레이 {Math.floor(g.stats.playTime / 60)}분</p>
      {ask ? <div className="row"><span>정말 처음부터?</span><span><button className="danger" onClick={() => { void reset(); onClose(); }}>초기화</button> <button className="tg" onClick={() => setAsk(false)}>취소</button></span></div>
        : <button className="danger wide" onClick={() => setAsk(true)}>데이터 초기화</button>}
      <button className="buy" onClick={onClose}>닫기</button>
    </div></div>
  );
}

function Modals() {
  const lastPP = useGame((s) => s.lastPP);
  useGame((s) => s.rev);
  const g = useGame.getState().game;
  if (g.clearedAt) {
    const min = Math.floor(g.stats.playTime / 60);
    return (
      <div className="modal"><div className="box ending" data-testid="ending">
        <div className="rainbow">🌈</div>
        <h2>도파민 해방!</h2>
        <p>1조 골드를 모아 마침내 자유가 됐어요.</p>
        <div className="end-stats">
          <div><b>{Math.floor(min / 60)}시간 {min % 60}분</b><span>플레이 시간</span></div>
          <div><b>{g.stats.clockOuts}회</b><span>퇴근</span></div>
          <div><b>{fmt(g.stats.totalBroken)}</b><span>부순 오브</span></div>
          <div><b>{fmt(g.stats.totalEarned)}</b><span>누적 골드</span></div>
        </div>
        <button className="buy" onClick={() => void useGame.getState().reset()} data-testid="restart">처음부터 다시</button>
      </div></div>
    );
  }
  if (lastPP !== null) {
    return (
      <div className="modal"><div className="box">
        <h3>퇴근 완료!</h3>
        <p>오늘도 수고했어요</p>
        <div className="big">+{fmt(lastPP)} PP</div>
        <p className="sub">PP로 영구 스킬을 찍고 다시 출근하세요</p>
        <button className="buy" onClick={() => useGame.getState().closePP()} data-testid="pp-ok">스킬 트리로</button>
      </div></div>
    );
  }
  return null;
}
