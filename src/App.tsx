import { useEffect, useRef, useState } from 'react';
import { FINAL_COST, SESS, SESS_BY, TREE, TREE_BY, type NodeDef, type SessId, type TreeId } from './data/content';
import { fmt, goldPerSecEstimate, ppFor, sessCost, sessReqMet, sessVisible, sl, tl, treeCost, treeReqMet, treeVisible, won } from './game/core/engine';
import { startPhaser } from './game/scene';
import { paused, pointer, useGame } from './store/gameStore';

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

function DevButton() {
  const g = useGame.getState().game;
  return <>{g.dev && <button className="dev on" onClick={() => useGame.getState().maxAll()} data-testid="max-all">풀스킬</button>}<button className={`dev${g.dev ? ' on' : ''}`} onClick={() => useGame.getState().toggleDev()} data-testid="dev">{g.dev ? 'DEV ON' : 'DEV'}</button></>;
}

// ───────── 공용 트리 지도 ─────────
type MapProps<T extends string> = {
  defs: NodeDef<T>[]; unit: number; initialZ: number;
  level: (id: T) => number; visible: (id: T) => boolean; can: (id: T) => boolean;
  sel: T | null; onTap: (id: T) => void; testPrefix: string; hubId?: T;
};
function TreeMap<T extends string>({ defs, unit: U, initialZ, level, visible, can, sel, onTap, testPrefix, hubId }: MapProps<T>) {
  const [view, setView] = useState({ x: 0, y: 0, z: initialZ });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const by = Object.fromEntries(defs.map((d) => [d.id, d])) as Record<T, NodeDef<T>>;
  const nodes = defs.filter((d) => visible(d.id));
  return (
    <div className="map" data-testid={`${testPrefix}map`}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false }; }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true; if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy })); }}
      onPointerUp={() => { setTimeout(() => (drag.current = null)); }}
      onPointerLeave={() => (drag.current = null)}
      onWheel={(e) => setView((v) => ({ ...v, z: Math.min(1.6, Math.max(0.4, v.z - e.deltaY * 0.001)) }))}>
      <div className="world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg className="lines" width="1" height="1">
          {nodes.filter((d) => d.parent).map((d) => {
            const p = by[d.parent!];
            return <line key={d.id} x1={p.x * U} y1={p.y * U} x2={d.x * U} y2={d.y * U} className={level(d.id) > 0 ? 'on' : ''} />;
          })}
        </svg>
        {nodes.map((d) => {
          const lv = level(d.id), max = lv >= d.max;
          return (
            <button key={d.id} className={`node${lv ? ' owned' : ''}${max ? ' max' : ''}${can(d.id) ? ' can' : ''}${d.id === hubId ? ' hub' : ''}${d.id === 'final' ? ' goal' : ''}${sel === d.id ? ' sel' : ''}`}
              style={{ left: d.x * U, top: d.y * U }} data-testid={`${testPrefix}${d.id}`}
              onClick={() => { if (!drag.current?.moved) onTap(d.id); }}>
              <span>{d.icon}</span>{d.id !== hubId && d.max > 1 && <em>{lv}/{d.max > 200 ? "∞" : d.max}</em>}
            </button>
          );
        })}
      </div>
      <div className="zoom"><button onClick={() => setView((v) => ({ ...v, z: Math.min(1.6, v.z + 0.15) }))}>＋</button><button onClick={() => setView((v) => ({ ...v, z: Math.max(0.4, v.z - 0.15) }))}>－</button><button onClick={() => setView({ x: 0, y: 0, z: initialZ })}>◎</button></div>
    </div>
  );
}

function Sheet({ icon, name, lvText, desc, warn, buyText, disabled, onBuy, onClose }: { icon: string; name: string; lvText: string; desc: string; warn?: string; buyText: string; disabled: boolean; onBuy: () => void; onClose: () => void }) {
  return (
    <div className="sheet" data-testid="sheet">
      <div className="sh-top"><span className="big-ic">{icon}</span><div className="grow"><b>{name}</b><div className="sub">{lvText}</div></div><button className="icon" onClick={onClose} aria-label="닫기">✕</button></div>
      <p>{desc}</p>
      {warn && <p className="warn">{warn}</p>}
      <button className="buy" disabled={disabled} onClick={onBuy} data-testid="buy-node">{buyText}</button>
    </div>
  );
}

// ───────── 근무 화면 (필드 + 근무 트리) ─────────
function Work() {
  useGame((s) => s.rev);
  const g = useGame.getState().game, over = g.field.over > 0;
  const [sel, setSel] = useState<SessId | null>(null);
  const [open, setOpen] = useState<false | 'sess' | 'pp'>(false);
  // 휴대폰·브라우저 뒤로가기로도 트리에서 게임으로 돌아온다
  useEffect(() => {
    paused.on = !!open; pointer.cur = null;
    if (!open) return;
    history.pushState({ tree: 1 }, '');
    const back = () => setOpen(false);
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [open]);
  const close = () => { if (history.state?.tree) history.back(); else setOpen(false); };
  const canAny = SESS.some((d) => sessReqMet(g, d.id) && sl(g, d.id) < d.max && g.sess.money >= sessCost(g, d.id) && d.id !== 'final');
  const can = (id: SessId) => sessReqMet(g, id) && sl(g, id) < SESS_BY[id].max && g.sess.money >= sessCost(g, id);
  return (
    <div className={`work${over ? ' over' : ''}`}>
      <header className="hdr">
        <div className="grow"><div className="lbl">GOLD</div><div className="gold" data-testid="gold">{g.dev ? '∞' : fmt(g.sess.money)}</div><div className="sub">{fmt(goldPerSecEstimate(g))}/초</div></div>
        <DevButton />
        <button className="out" onClick={() => useGame.getState().clockOut()} data-testid="clockout">퇴근<small>+{fmt(ppFor(g))} PP</small></button>
      </header>
      {g.field.fever > 0 && <div className="fever" data-testid="fever">🔥 FEVER 골드 ×2 · {g.field.fever.toFixed(1)}초</div>}
      {sl(g, 'overload') > 0 && (
        <div className="gauge"><i style={{ width: `${over ? (g.field.over / (6 + 2 * tl(g, 'overT'))) * 100 : g.field.gauge}%` }} className={over ? 'act' : ''} /><span>{over ? `OVERLOAD ${g.field.over.toFixed(1)}초 · 골드 ×5` : '오버로드'}</span></div>
      )}
      <Stage />
      {sessReqMet(g, 'final') && (
        <button className="final" disabled={g.sess.money < FINAL_COST} onClick={() => useGame.getState().buySess('final')} data-testid="final-buy">
          <b>🌈 도파민 해방</b><span>{won(Math.min(g.sess.money, FINAL_COST))} / {won(FINAL_COST)}</span>
          <i style={{ width: `${Math.min(100, (g.sess.money / FINAL_COST) * 100)}%` }} />
        </button>
      )}
      <QuickBar />
      <div className="treebtns">
        <button className={`opentree${canAny ? ' can' : ''}`} onClick={() => setOpen('sess')} data-testid="open-tree">🌳 스킬 트리{canAny && <i>강화 가능</i>}</button>
        <button className="opentree pp" onClick={() => setOpen('pp')} data-testid="open-pp">🏢 퇴근 트리</button>
      </div>
      {open === 'pp' && <PPPreview onBack={close} />}
      {open === 'sess' && <div className="sesstree" data-testid="sesstree">
        <div className="tt"><button className="back" onClick={close} data-testid="back">← 게임으로</button><span className="grow">근무 트리</span><b className="tgold">{g.dev ? '∞' : fmt(g.sess.money)} 골드</b></div>
        <small className="tsub">골드로 강화 · 퇴근하면 초기화 · 필드는 계속 돌아가요</small>
        <TreeMap defs={SESS} unit={64} initialZ={Math.min(0.9, window.innerWidth / 560)} level={(id) => sl(g, id)} visible={(id) => sessVisible(g, id)} can={can}
          sel={sel} onTap={setSel} testPrefix="sess-" />
        {sel && (() => {
          const d = SESS_BY[sel], lv = sl(g, sel), max = lv >= d.max, c = sessCost(g, sel);
          const missing = (d.also ?? []).filter((a) => sl(g, a) === 0);
          return <Sheet icon={d.icon} name={d.name} lvText={`Lv ${lv} / ${d.max}`} desc={d.desc}
            warn={missing.length ? `필요: ${missing.map((m) => SESS_BY[m].name).join(', ')}` : undefined}
            buyText={max ? '최대 레벨' : `${sel === 'final' ? won(c) : fmt(c)} 골드로 강화`} disabled={max || !sessReqMet(g, sel) || g.sess.money < c}
            onBuy={() => useGame.getState().buySess(sel)} onClose={() => setSel(null)} />;
        })()}
      </div>}
    </div>
  );
}

function Stage() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const game = startPhaser(ref.current!); return () => game.destroy(true); }, []);
  return <div className="stage" ref={ref} data-testid="stage" />;
}

/** 필드 아래 빠른 강화 줄: 지금 찍을 수 있는 근무 트리 노드 */
function QuickBar() {
  const g = useGame.getState().game;
  const list = SESS.filter((d) => d.id !== 'final' && sessReqMet(g, d.id) && sl(g, d.id) < d.max);
  return (
    <div className="quick" data-testid="quick">
      {list.map((d) => {
        const c = sessCost(g, d.id), ok = g.sess.money >= c;
        return (
          <button key={d.id} className={`q${ok ? ' ok' : ''}`} aria-disabled={!ok} onClick={() => ok && useGame.getState().buySess(d.id)} data-testid={`q-${d.id}`}>
            <span className="ic">{d.icon}</span><b>{d.name}</b><small>Lv{sl(g, d.id)} · <em>{fmt(c)}</em></small>
          </button>
        );
      })}
    </div>
  );
}

/** 근무 중 퇴근 트리 미리보기 (구매는 퇴근 후) */
function PPPreview({ onBack }: { onBack: () => void }) {
  const g = useGame.getState().game;
  const [sel, setSel] = useState<TreeId | null>(null);
  const after = g.pp + ppFor(g);
  return (
    <div className="sesstree" data-testid="pp-preview">
      <div className="tt"><button className="back" onClick={onBack} data-testid="back">← 게임으로</button><span className="grow">퇴근 트리</span><b className="tpp">{fmt(g.pp)} PP</b></div>
      <small className="tsub">미리보기 · 지금 퇴근하면 {fmt(after)} PP (+{fmt(ppFor(g))}) · 구매는 퇴근 후에</small>
      <TreeMap defs={TREE} unit={84} initialZ={Math.min(0.85, window.innerWidth / 680)} level={(id) => tl(g, id)} visible={() => true}
        can={(id) => id !== 'hub' && treeReqMet(g, id) && tl(g, id) < TREE_BY[id].max && after >= treeCost(g, id)}
        sel={sel} onTap={(id) => id !== 'hub' && setSel(id)} testPrefix="pv-" hubId="hub" />
      {sel && (() => {
        const d = TREE_BY[sel], lv = tl(g, sel), max = lv >= d.max, c = treeCost(g, sel);
        const locked = !treeVisible(g, sel) && d.parent ? `먼저 ${TREE_BY[d.parent].name}을(를) 찍어야 해요` : undefined;
        return <Sheet icon={d.icon} name={d.name} lvText={`Lv ${lv} / ${d.max > 200 ? '∞' : d.max} · ${fmt(c)} PP`} desc={d.desc}
          warn={max ? undefined : locked ?? (after >= c ? '지금 퇴근하면 살 수 있어요' : `${fmt(c - after)} PP 더 필요해요`)}
          buyText="퇴근 후 구매할 수 있어요" disabled onBuy={() => {}} onClose={() => setSel(null)} />;
      })()}
    </div>
  );
}

// ───────── 퇴근 화면 (퇴근 트리) ─────────
function TreeScreen() {
  useGame((s) => s.rev);
  const g = useGame.getState().game;
  const [sel, setSel] = useState<TreeId | null>(null);
  const [respecAsk, setRespecAsk] = useState(false);
  const [settings, setSettings] = useState(false);
  const can = (id: TreeId) => id !== 'hub' && treeReqMet(g, id) && tl(g, id) < TREE_BY[id].max && g.pp >= treeCost(g, id);
  return (
    <div className="tree">
      <header className="hdr">
        <div className="grow"><div className="lbl">포인트</div><div className="pp" data-testid="pp">{fmt(g.pp)} PP</div>
          <div className="sub">퇴근 트리 · 근무 시작할 때 받는 영구 버프</div></div>
        <DevButton />
        <button className="icon" onClick={() => setSettings(true)} aria-label="설정">⚙️</button>
      </header>
      <TreeMap defs={TREE} unit={84} initialZ={Math.min(1, window.innerWidth / 620)} level={(id) => tl(g, id)} visible={(id) => treeVisible(g, id)} can={can}
        sel={sel} onTap={(id) => (id === 'hub' ? useGame.getState().go('work') : setSel(id))} testPrefix="node-" hubId="hub" />
      {sel ? (() => {
        const d = TREE_BY[sel], lv = tl(g, sel), max = lv >= d.max, c = treeCost(g, sel);
        return <Sheet icon={d.icon} name={d.name} lvText={`Lv ${lv} / ${d.max > 99 ? '∞' : d.max}`} desc={d.desc} buyText={max ? '최대 레벨' : `${fmt(c)} PP로 구매`}
          disabled={max || !treeReqMet(g, sel) || g.pp < c} onBuy={() => useGame.getState().buyTree(sel)} onClose={() => setSel(null)} />;
      })() : (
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
        <p>{won(FINAL_COST)} 골드를 모아 마침내 자유가 됐어요.</p>
        <div className="end-stats">
          <div><b>{Math.floor(min / 60)}시간 {min % 60}분</b><span>플레이 시간</span></div>
          <div><b>{g.stats.clockOuts}회</b><span>퇴근</span></div>
          <div><b>{fmt(g.stats.totalBroken)}</b><span>부순 오브</span></div>
          <div><b>{fmt(g.stats.totalEarned)}</b><span>누적 골드</span></div>
        </div>
        <button className="buy" onClick={() => void useGame.getState().reset()} data-testid="restart">처음부터 다시</button>
        <button className="ghost wide" onClick={() => useGame.getState().undoClear()} data-testid="undo-clear">취소{g.dev ? '' : ' (골드 돌려받고 계속하기)'}</button>
      </div></div>
    );
  }
  if (lastPP !== null) {
    return (
      <div className="modal"><div className="box">
        <h3>퇴근 완료!</h3>
        <p>오늘도 수고했어요</p>
        <div className="big">+{fmt(lastPP)} PP</div>
        <p className="sub">퇴근 트리에서 버프를 찍고 다시 출근하세요</p>
        <button className="buy" onClick={() => useGame.getState().closePP()} data-testid="pp-ok">퇴근 트리로</button>
      </div></div>
    );
  }
  return null;
}
