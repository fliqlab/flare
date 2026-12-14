import { useEffect, useState } from 'react';
import { resetSave, useGame } from '../state/store';
import { Coin, Gem, Logo, Orb } from '../components/Bits';
import { mediaUrl } from '../components/Media';
import { config, firstEpisodeOf, GUY_INFO, GUYS, items, story, type Rarity, type ResultKey } from '../content';
import { audio } from '../audio/audio';
import { callLog, health } from '../live/ai';

export function Title() {
  const { go } = useGame.getState();
  useEffect(() => { audio.play('main'); }, []);
  return (
    <div className="screen title-screen" onClick={(e) => {
      if ((e.target as HTMLElement).closest('.logo')) return;
      audio.unlock(); audio.play('main'); go('runs');
    }}>
      <div className="shot-layer">
        <video className="shot" src={mediaUrl('TITLE.SKY').replace('.webp', '.mp4')} poster={mediaUrl('TITLE.SKY')} autoPlay muted loop playsInline />
      </div>
      <div className="title-center"><Logo size={64} /></div>
      <div className="title-foot">
        <div className="title-tap">Tap to enter the timeline</div>
      </div>
    </div>
  );
}

export function EndCard() {
  const s = useGame((x) => x.save);
  const go = useGame((x) => x.go);
  return (
    <div className="page end-screen">
      <div className="scroll" style={{ flex: 1, padding: 'calc(var(--safe-top) + 40px) 22px 30px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div style={{ position: 'relative', width: 64, height: 64 }}><Orb style={{ left: 0, top: 0 }} talking /></div>
        <h1 className="display" style={{ fontSize: 40, margin: 0 }}>Season 1 continues soon</h1>
        <p className="fine" style={{ fontSize: 14 }}>You've stepped into all three lives. Episode 2 of each timeline is being written.</p>
        <div style={{ width: '100%', display: 'grid', gap: 10, marginTop: 8 }}>
          {GUYS.map((g) => (
            <div key={g} className="gate" style={{ margin: 0, textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ color: GUY_INFO[g].accent }}>{GUY_INFO[g].short}</b><span className="fine">{s.chem[g]} / {config.seasonGate} · best date {s.episodes[firstEpisodeOf[g]]?.best ?? '-'}</span></div>
              <div className="track"><i style={{ width: `${Math.min(100, (s.chem[g] / config.seasonGate) * 100)}%`, background: GUY_INFO[g].accent }} /></div>
            </div>
          ))}
        </div>
        <p className="display" style={{ fontStyle: 'italic', fontSize: 20, margin: '10px 0 0' }}>“Three men. One you. Zero answers. Love that for us.”</p>
        <p className="fine">Timeline Stability {s.stab} · {Object.keys(s.owned).length} pieces · {s.memories.length} memories</p>
        <button className="btn primary wide" onClick={() => go('hub')}>Back to the studio</button>
      </div>
    </div>
  );
}

/** Store: dummy purchases that work. No real payments. */
export function Store() {
  const open = useGame((x) => x.storeOpen);
  const s = useGame((x) => x.save);
  const { set, patch, convertCoins, toast } = useGame.getState();
  if (!open) return null;
  const buy = (title: string, price: string, grant: () => void) => set({ purchase: { title, price, grant } });
  const st = config.store;
  return (
    <div className="modal" onClick={() => set({ storeOpen: false })}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center' }}><h2>Store</h2><span className="spacer" /><button className="icon-btn" onClick={() => set({ storeOpen: false })}>✕</button></div>
        <div className="fine">Test store: prices are shown, nothing is charged.</div>
        {!s.starterBought && (
          <div className="starter">
            <div style={{ fontSize: 34 }}>🌌</div>
            <div style={{ flex: 1 }}><b>{st.starter.title}</b><div className="fine">{st.starter.desc}</div></div>
            <button className="btn primary small" onClick={() => buy(st.starter.title, st.starter.price, () => patch((x) => ({ ...x, starterBought: true, wallet: { gems: x.wallet.gems + st.starter.gems, coins: x.wallet.coins + st.starter.coins } })))}>{st.starter.price}</button>
          </div>
        )}
        <h3 className="section-title" style={{ margin: '14px 0 12px' }}>Gems</h3>
        <div className="prod-grid">
          {st.gemPacks.map((p) => (
            <div key={p.id} className="prod">
              {'tag' in p && p.tag && <span className="ribbon">{p.tag}</span>}
              <Gem size={30} /><span className="amt">{p.gems.toLocaleString()}</span>
              <button className="price" onClick={() => buy(`${p.gems.toLocaleString()} gems`, p.price, () => patch((x) => ({ ...x, wallet: { ...x.wallet, gems: x.wallet.gems + p.gems } })))}>{p.price}</button>
            </div>
          ))}
        </div>
        <h3 className="section-title" style={{ margin: '18px 0 12px' }}>Coins</h3>
        <div className="prod-grid">
          {st.coinPacks.map((p) => (
            <div key={p.id} className="prod">
              <Coin size={30} /><span className="amt">{p.coins.toLocaleString()}</span>
              <button className="price" onClick={() => buy(`${p.coins.toLocaleString()} coins`, p.price, () => patch((x) => ({ ...x, wallet: { ...x.wallet, coins: x.wallet.coins + p.coins } })))}>{p.price}</button>
            </div>
          ))}
          <div className="prod">
            <span style={{ fontSize: 13, fontWeight: 800 }}>Exchange</span>
            <span className="fine" style={{ textAlign: 'center' }}><Coin size={12} /> {config.coinsPerGem} → <Gem size={12} /> 1</span>
            <button className="price" onClick={() => { if (convertCoins(5)) toast('+5 gems', 'reward', '#7dffc4'); }}>5 gems</button>
          </div>
        </div>
        <p className="fine" style={{ marginTop: 14 }}>A chest is {config.prices.chest} gems. A 10-pull is {config.prices.tenPull.toLocaleString()}. You have <Coin size={11} /> {s.wallet.coins.toLocaleString()} and <Gem size={11} /> {s.wallet.gems.toLocaleString()}.</p>
      </div>
    </div>
  );
}

export function PurchaseConfirm() {
  const p = useGame((x) => x.purchase);
  const set = useGame((x) => x.set);
  if (!p) return null;
  return (
    <div className="modal" style={{ justifyContent: 'center', zIndex: 96 }} onClick={() => set({ purchase: null })}>
      <div className="panel" style={{ borderRadius: 22, margin: 20 }} onClick={(e) => e.stopPropagation()}>
        <div className="fine" style={{ letterSpacing: '.2em', fontWeight: 800 }}>TEST PURCHASE</div>
        <h2 style={{ fontSize: 26 }}>{p.title}</h2>
        <p className="fine">{p.price} · this is a prototype. No charge, no payment details. Your test wallet is topped up.</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => set({ purchase: null })}>Cancel</button>
          <button className="btn primary" style={{ flex: 1 }} onClick={() => { p.grant(); audio.sfx('coin'); useGame.getState().toast(`${p.title} added`, 'reward', '#7dffc4'); set({ purchase: null }); }}>Buy · {p.price}</button>
        </div>
      </div>
    </div>
  );
}

export function Confirm() {
  const c = useGame((x) => x.confirm);
  const set = useGame((x) => x.set);
  if (!c) return null;
  return (
    <div className="modal" style={{ justifyContent: 'center', zIndex: 97 }} onClick={() => set({ confirm: null })}>
      <div className="panel" style={{ borderRadius: 22, margin: 20 }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ fontSize: 26 }}>{c.title}</h2><p className="fine">{c.body}</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => set({ confirm: null })}>Cancel</button>
          <button className="btn primary" style={{ flex: 1 }} onClick={() => { set({ confirm: null }); c.onOk(); }}>{c.ok}</button>
        </div>
      </div>
    </div>
  );
}

export function Crash() {
  const crash = useGame((x) => x.crash);
  const run = useGame((x) => x.save.run);
  if (!crash) return null;
  return (
    <div className="crash">
      <div className="fine" style={{ letterSpacing: '.3em', color: 'var(--danger)', fontWeight: 800 }}>TIMELINE STABILITY 0</div>
      <h1>The timelines crashed.</h1>
      <p className="fine" style={{ fontSize: 14 }}>Everything snaps back to the start of this episode. You keep every outfit, memory, chemistry point and gem.</p>
      <button className="btn primary" onClick={() => { useGame.getState().patch((s) => ({ ...s, stab: config.stability.crashRestoreTo })); useGame.getState().set({ crash: false }); if (run) useGame.getState().startEpisode(run.ep); }}>Try again</button>
    </div>
  );
}

/** Dev menu: triple-tap the FLARE logo. */
export function Dev() {
  const open = useGame((x) => x.devOpen);
  const s = useGame((x) => x.save);
  const { set, patch, startEpisode, toast } = useGame.getState();
  const [tab, setTab] = useState<'story' | 'wallet' | 'chem' | 'gacha' | 'ai'>('story');
  const [ep, setEp] = useState('OP00');
  const [grantId, setGrantId] = useState('L01');
  const [, force] = useState(0);
  if (!open) return null;
  const setS = (f: Parameters<typeof patch>[0]) => patch(f);
  const scenes = story.episodes[ep].nodes.filter((n) => n.t === 'scene') as { id: string; loc: string }[];
  const wallet = (k: 'gems' | 'coins', n: number) => setS((x) => ({ ...x, wallet: { ...x.wallet, [k]: Math.max(0, x.wallet[k] + n) } }));
  const close = () => set({ devOpen: false });
  return (
    <div className="modal" style={{ zIndex: 98 }} onClick={close}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center' }}><h2>Dev menu</h2><span className="spacer" /><button className="icon-btn" onClick={close}>✕</button></div>
        <div className="dev-tabs">
          {(['story', 'wallet', 'chem', 'gacha', 'ai'] as const).map((t) => <button key={t} className={`filter ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{{ story: 'Story', wallet: 'Wallet', chem: 'Chemistry & Stability', gacha: 'Gacha', ai: 'AI' }[t]}</button>)}
        </div>

        {tab === 'story' && <>
          <div className="dev-row"><label>Episode</label>
            <select value={ep} onChange={(e) => setEp(e.target.value)}>{Object.values(story.episodes).map((e) => <option key={e.id} value={e.id}>{e.id} · {e.title}</option>)}</select>
            <button className="btn primary small" onClick={() => { close(); startEpisode(ep); }}>Play</button>
          </div>
          <div className="dev-row"><label>Jump to scene</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{scenes.map((sc) => <button key={sc.id} className="filter" onClick={() => { close(); if (!s.basicsGranted) grantAllBasics(); startEpisode(ep, sc.id); }}>{sc.id} · {sc.loc}</button>)}</div>
          </div>
          <div className="dev-row"><label>Force next date result</label>
            <select value={s.settings.forceResult ?? ''} onChange={(e) => setS((x) => ({ ...x, settings: { ...x.settings, forceResult: (e.target.value || null) as ResultKey | null } }))}>
              <option value="">Off (score decides)</option><option>HIGH</option><option>PASS</option><option>FAIL</option>
            </select>
          </div>
          <div className="dev-row"><label>Shortcuts</label>
            <button className="btn ghost small" onClick={() => { setS((x) => ({ ...x, run: null, hubIntroDone: true, stabVisible: true, firstGuy: x.firstGuy ?? 'DANIEL', episodes: { ...x.episodes, OP00: { done: true, plays: 1 }, HUB00: { done: true, plays: 1 } } })); grantAllBasics(); close(); useGame.getState().go('hub'); }}>Skip to hub</button>
            <button className="btn ghost small" onClick={() => { close(); useGame.getState().go('end'); }}>End card</button>
            <button className="btn ghost small" onClick={() => { close(); useGame.getState().go('title'); }}>Title</button>
          </div>
          <div className="dev-row"><label>Reset prototype</label><button className="btn small" style={{ background: 'var(--danger)', color: '#fff' }} onClick={() => { resetSave(); toast('Run deleted'); }}>Delete this run</button></div>
        </>}

        {tab === 'wallet' && <>
          {(['gems', 'coins'] as const).map((k) => (
            <div key={k} className="dev-row"><label>{k === 'gems' ? <><Gem /> Gems</> : <><Coin /> Coins</>} · <b style={{ color: '#fff' }}>{s.wallet[k].toLocaleString()}</b></label>
              {[-1000, -100, 100, 1000, 10000].map((n) => <button key={n} className="filter" onClick={() => wallet(k, n)}>{n > 0 ? '+' : ''}{n.toLocaleString()}</button>)}
              <button className="filter" onClick={() => setS((x) => ({ ...x, wallet: { ...x.wallet, [k]: 0 } }))}>0</button>
            </div>
          ))}
          <div className="dev-row"><label>Store</label><button className="btn primary small" onClick={() => set({ devOpen: false, storeOpen: true })}>Open store</button><button className="btn ghost small" onClick={() => setS((x) => ({ ...x, starterBought: false }))}>Re-offer starter pack</button></div>
        </>}

        {tab === 'chem' && <>
          {GUYS.map((g) => (
            <div key={g} className="dev-row"><label style={{ color: GUY_INFO[g].accent }}>{GUY_INFO[g].short} · {s.chem[g]}</label>
              <input type="range" min={0} max={400} value={s.chem[g]} onChange={(e) => setS((x) => ({ ...x, chem: { ...x.chem, [g]: Number(e.target.value) } }))} />
            </div>
          ))}
          <div className="dev-row"><label>Timeline Stability · {s.stab}</label>
            <input type="range" min={0} max={100} step={0.5} value={s.stab} onChange={(e) => setS((x) => ({ ...x, stab: Number(e.target.value), stabVisible: true }))} />
          </div>
          <div className="dev-row"><label>Crash test</label><button className="btn ghost small" onClick={() => { setS((x) => ({ ...x, stab: 0 })); if (s.run) set({ crash: true, devOpen: false }); else toast('Start an episode first'); }}>Set 0 and crash</button></div>
        </>}

        {tab === 'gacha' && <>
          <div className="dev-row"><label>Pity · {s.pity} (legendary at {config.pity.hard}) · total pulls {s.totalPulls}</label>
            <input type="number" value={s.pity} min={0} max={69} onChange={(e) => setS((x) => ({ ...x, pity: Math.max(0, Math.min(69, Number(e.target.value))) }))} style={{ width: 70 }} />
            <button className="filter" onClick={() => setS((x) => ({ ...x, pity: 59 }))}>59</button><button className="filter" onClick={() => setS((x) => ({ ...x, pity: 69 }))}>69</button>
          </div>
          <div className="dev-row"><label>Force next pull rarity</label>
            <select value={s.settings.forceRarity ?? ''} onChange={(e) => setS((x) => ({ ...x, settings: { ...x.settings, forceRarity: (e.target.value || null) as Rarity | null } }))}>
              <option value="">Off</option><option value="common">Common</option><option value="rare">Rare</option><option value="legendary">Legendary</option>
            </select>
          </div>
          <div className="dev-row"><label>Legendary on 3rd pull (test switch)</label>
            <input type="checkbox" checked={!!s.settings.legendaryOnN} onChange={(e) => setS((x) => ({ ...x, settings: { ...x.settings, legendaryOnN: e.target.checked ? config.testLegendaryOnPull : null } }))} />
          </div>
          <div className="dev-row"><label>Grant item</label>
            <select value={grantId} onChange={(e) => setGrantId(e.target.value)}>{items.filter((i) => i.rarity !== 'basic').map((i) => <option key={i.id} value={i.id}>{i.id} · {i.name} ({i.rarity})</option>)}</select>
            <button className="btn primary small" onClick={() => { useGame.setState((st) => ({ save: grantItem(st.save, grantId) })); toast(`Granted ${grantId}`); }}>Grant</button>
          </div>
          <div className="dev-row"><label>Unlock all</label>
            <button className="btn ghost small" onClick={() => { useGame.setState((st) => { let x = st.save; for (const i of items) x = grantItem(x, i.id); return { save: { ...x, memories: [...new Set([...x.memories, 'M00'])] } }; }); toast('All items and memories unlocked'); }}>All items + memories</button>
          </div>
        </>}

        {tab === 'ai' && <>
          <div className="dev-row"><label>Live generation</label><input type="checkbox" checked={s.settings.live} onChange={(e) => setS((x) => ({ ...x, settings: { ...x.settings, live: e.target.checked } }))} /><span className="fine">{s.settings.live ? 'On: date reveals and power-up lines call the proxy' : 'Off: pre-built art and lines only'}</span></div>
          <div className="dev-row"><label>Proxy URL</label><input type="text" style={{ flex: 2 }} value={s.settings.proxyUrl} onChange={(e) => setS((x) => ({ ...x, settings: { ...x.settings, proxyUrl: e.target.value } }))} /></div>
          <div className="dev-row"><label>Status</label><button className="btn ghost small" onClick={async () => { await health(s.settings.proxyUrl); force((n) => n + 1); }}>Check proxy</button></div>
          <div className="mono" style={{ maxHeight: 260, overflow: 'auto', marginTop: 8 }}>
            {callLog.length ? callLog.map((c) => `${new Date(c.at).toLocaleTimeString()} ${c.kind} ${c.ok ? 'OK' : 'FAIL'} ${c.ms}ms\n${c.detail}\n`).join('\n') : 'No calls yet.'}
          </div>
        </>}
      </div>
    </div>
  );
}

function grantItem(s: ReturnType<typeof useGame.getState>['save'], id: string) {
  const it = items.find((i) => i.id === id)!;
  const cur = s.owned[id];
  return {
    ...s,
    owned: { ...s.owned, [id]: { charges: it.rarity === 'basic' ? null : (cur?.charges ?? 0) + (it.rarity === 'common' ? config.charges.common : config.charges.rare), seen: false } },
    memories: it.memory && !s.memories.includes(id) ? [...s.memories, id] : s.memories,
  };
}
function grantAllBasics() {
  useGame.setState((st) => { let x = st.save; for (const i of items.filter((i) => i.rarity === 'basic')) x = grantItem(x, i.id); return { save: { ...x, basicsGranted: true } }; });
}
