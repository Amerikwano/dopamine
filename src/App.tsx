import { useEffect, useRef, useState } from 'react';
import { COMBOS, SKILLS, UNLOCKS, hitsAt, type SkillId } from './data/skills';
import { clickCost, clickPower, comboActive, fmt, gps, playerLevel, skillCost } from './game/core/engine';
import { startPhaser } from './game/scene';
import { useGame } from './store/gameStore';

type Tab = 'game' | 'skills' | 'settings';

export default function App() {
  const ready = useGame((s) => s.ready);
  useEffect(() => { void useGame.getState().init(); }, []);
  const [tab, setTab] = useState<Tab>('game');
  if (!ready) return <div className="app" />;
  return (
    <div className={`app${useGame.getState().game.overload.active > 0 ? ' over' : ''}`}>
      <Header />
      <Stage />
      {tab === 'game' && <Bottom onShop={() => setTab('skills')} />}
      {tab === 'skills' && <Shop />}
      {tab === 'settings' && <Settings />}
      <nav className="nav">
        {([['game', '⚡', '게임'], ['skills', '🔥', '스킬'], ['settings', '⚙️', '설정']] as const).map(([k, i, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-testid={`tab-${k}`}><span>{i}</span>{l}</button>
        ))}
      </nav>
      <Modals />
    </div>
  );
}

function Header() {
  useGame((s) => s.rev);
  const g = useGame.getState().game;
  return (
    <header className="hdr">
      <div><div className="lbl">GOLD</div><div className="gold" data-testid="gold">{fmt(g.player.gold)}</div></div>
      <div className="right"><div className="lbl">초당</div><div className="gps">{fmt(gps(g))}/s</div></div>
      <div className="right"><div className="lbl">LEVEL</div><div className="lv">{playerLevel(g)}</div></div>
    </header>
  );
}

function Stage() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const game = startPhaser(ref.current!); return () => game.destroy(true); }, []);
  return <div className="stage" ref={ref} data-testid="stage" />;
}

function Gauge() {
  useGame((s) => s.rev);
  const o = useGame.getState().game.overload;
  const active = o.active > 0, full = o.gauge >= 100;
  const pct = active ? (o.active / 10) * 100 : o.gauge;
  return (
    <div className="gauge">
      <div className="bar"><i style={{ width: `${pct}%` }} className={active ? 'act' : full ? 'full' : ''} /></div>
      <button className={`ob${full || active ? ' ready' : ''}`} disabled={!full || active} onClick={() => useGame.getState().overload()} data-testid="overload">
        {active ? `${o.active.toFixed(1)}초` : full ? 'OVERLOAD!' : `${Math.floor(o.gauge)}%`}
      </button>
    </div>
  );
}

function Bottom({ onShop }: { onShop: () => void }) {
  useGame((s) => s.rev);
  const g = useGame.getState().game, buy = useGame.getState().buy;
  const cc = clickCost(g);
  return (
    <div className="bottom">
      <Gauge />
      <div className="quick">
        <button className="q" disabled={g.player.gold < cc} onClick={() => buy('click')} data-testid="quick-click">
          <span className="ic">👆</span><b>클릭 {clickPower(g)}</b><small>{fmt(cc)}</small>
        </button>
        {SKILLS.map((d) => {
          const lv = g.skills[d.id].level, c = skillCost(g, d.id), max = lv >= d.maxLevel;
          return (
            <button key={d.id} className={`q${lv ? '' : ' locked'}`} disabled={max || g.player.gold < c} onClick={() => buy(d.id)} data-testid={`quick-${d.id}`} style={{ ['--c' as string]: d.css }}>
              <span className="ic">{d.icon}</span><b>{lv ? `Lv${lv}` : d.name}</b><small>{max ? 'MAX' : fmt(c)}</small>
            </button>
          );
        })}
      </div>
      <button className="more" onClick={onShop}>스킬 자세히 보기 ›</button>
    </div>
  );
}

function Shop() {
  useGame((s) => s.rev);
  const g = useGame.getState().game, buy = useGame.getState().buy;
  const cc = clickCost(g);
  return (
    <div className="panel" data-testid="shop">
      <Gauge />
      <div className="card" style={{ ['--c' as string]: '#ff4fd8' }}>
        <div className="ci">👆</div>
        <div className="cb"><b>클릭 강화 <em>Lv{g.player.clickLevel}</em></b><p>클릭 1번에 {clickPower(g)} → {clickPower({ ...g, player: { ...g.player, clickLevel: g.player.clickLevel + 1 } })} 골드</p></div>
        <button disabled={g.player.gold < cc} onClick={() => buy('click')}>{fmt(cc)}</button>
      </div>
      {SKILLS.map((d) => {
        const lv = g.skills[d.id].level, c = skillCost(g, d.id), max = lv >= d.maxLevel;
        const next = UNLOCKS.find((u) => u.level > lv);
        return (
          <div key={d.id} className={`card${lv ? '' : ' locked'}`} style={{ ['--c' as string]: d.css }} data-testid={`card-${d.id}`}>
            <div className="ci">{d.icon}</div>
            <div className="cb">
              <b>{d.name} <small>{d.category}</small> <em>Lv{lv}/{d.maxLevel}</em></b>
              <p>{d.desc} · {d.interval}초마다 {hitsAt(Math.max(lv, 1))}타</p>
              {next && <p className="nx">Lv{next.level}: {next.text}</p>}
            </div>
            <button disabled={max || g.player.gold < c} onClick={() => buy(d.id as SkillId)}>{max ? 'MAX' : lv ? `강화 ${fmt(c)}` : `구매 ${fmt(c)}`}</button>
          </div>
        );
      })}
      <h4>스킬 조합</h4>
      {COMBOS.map((c) => {
        const on = comboActive(g, c.id);
        return (
          <div key={c.id} className={`combo${on ? ' on' : ''}`} data-testid={`combo-${c.id}`}>
            <b>{on ? '✅' : '🔒'} {c.name}</b>
            <p>{c.needs.map((n) => SKILLS.find((s) => s.id === n)!.name).join(' + ')} 각각 Lv{c.level} 이상 → {c.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

function Settings() {
  useGame((s) => s.rev);
  const { game: g, setting, reset } = useGame.getState();
  const [confirm, setConfirm] = useState(false);
  const row = (label: string, on: boolean, f: () => void) => (
    <div className="row"><span>{label}</span><button className={`tg${on ? ' on' : ''}`} onClick={f}>{on ? '켜짐' : '꺼짐'}</button></div>
  );
  return (
    <div className="panel">
      {row('효과음', g.settings.soundEnabled, () => setting('soundEnabled', !g.settings.soundEnabled))}
      {row('진동', g.settings.vibrationEnabled, () => setting('vibrationEnabled', !g.settings.vibrationEnabled))}
      {row('고화질 이펙트', g.settings.quality === 'high', () => setting('quality', g.settings.quality === 'high' ? 'low' : 'high'))}
      <div className="row"><span>클라우드 동기화</span><small>준비 중 (지금은 이 기기에 저장)</small></div>
      <div className="stats">
        총 클릭 {fmt(g.stats.totalClicks)} · 최고 콤보 {g.stats.bestCombo} · 오버로드 {g.stats.totalOverloads}회<br />
        누적 골드 {fmt(g.stats.totalGoldEarned)} · 플레이 {Math.floor(g.stats.totalPlayTime / 60)}분
      </div>
      {confirm
        ? <div className="row"><span>정말 처음부터 할까요?</span><span><button className="danger" onClick={() => { void reset(); setConfirm(false); }}>초기화</button> <button onClick={() => setConfirm(false)}>취소</button></span></div>
        : <button className="danger wide" onClick={() => setConfirm(true)}>데이터 초기화</button>}
    </div>
  );
}

function Modals() {
  const offline = useGame((s) => s.offline), result = useGame((s) => s.overloadResult);
  if (offline) {
    const h = Math.floor(offline.sec / 3600), m = Math.floor((offline.sec % 3600) / 60);
    return (
      <div className="modal"><div className="box">
        <h3>돌아오셨군요!</h3>
        <p>{h ? `${h}시간 ` : ''}{m}분 동안 스킬이 일했어요</p>
        <div className="big">+{fmt(offline.gold)}</div>
        <button onClick={() => useGame.getState().claim()} data-testid="claim">받기</button>
      </div></div>
    );
  }
  if (result !== null) {
    return (
      <div className="modal"><div className="box over">
        <h3>OVERLOAD 결과</h3>
        <div className="big">+{fmt(result)}</div>
        <button onClick={() => useGame.getState().closeResult()} data-testid="result-ok">계속하기</button>
      </div></div>
    );
  }
  return null;
}
