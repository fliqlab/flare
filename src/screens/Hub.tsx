import { avatarsOn, herName } from '../game/avatar';
import { useEffect, useState } from 'react';
import { useGame } from '../state/store';
import { Backdrop, Img } from '../components/Media';
import { Bubble, Orb, StabMeter, TopBar } from '../components/Bits';
import { config, firstEpisodeOf, GUY_INFO, GUYS, seasons, type Guy } from '../content';
import { audio } from '../audio/audio';

/** Alicia's studio: the main timeline and the game hub. Tap things in the room. */
export function Hub() {
  const s = useGame((x) => x.save);
  const { go, set, say } = useGame.getState();
  const [talk, setTalk] = useState(false);
  useEffect(() => { audio.play('main'); }, []);
  useEffect(() => {
    const t = setInterval(() => say('idle'), 30000);
    return () => clearInterval(t);
  }, []);
  const bubble = useGame((x) => x.bubble);
  useEffect(() => { if (!bubble) return; setTalk(true); const t = setTimeout(() => setTalk(false), 2200); return () => clearTimeout(t); }, [bubble]);

  const newItems = Object.values(s.owned).filter((o) => !o.seen).length;
  const unseenMem = s.memories.filter((m) => !s.seen[`mem:${m}`]).length;
  const nextGuy = GUYS.find((g) => !s.episodes[firstEpisodeOf[g]]?.done);
  const openTimeline = (g: Guy) => { audio.sfx('tap'); set({ timelineGuy: g }); go('timeline'); };

  return (
    <div className="screen hub">
      <Backdrop code={`STUDIO.${s.studio.design}`} push={false} />
      {s.stab < 40 && <div className="ambient-glitch" style={{ opacity: (40 - s.stab) / 40 }} />}
      <TopBar><StabMeter onClick={() => set({ bubble: { text: `Timeline Stability: ${s.stab}. Great dates push it up, bad ones push it down. If the timelines break down, something bad happens.`, key: Date.now() } })} /></TopBar>

      <div className="portraits">
        {GUYS.map((g) => {
          const chem = s.chem[g];
          const unvisited = !s.episodes[firstEpisodeOf[g]]?.done;
          return (
            <button key={g} className={`portrait-frame ${unvisited ? 'glow' : ''}`} style={{ ['--accent' as string]: GUY_INFO[g].accent }} onClick={() => openTimeline(g)}>
              <div className="pic"><Img code={`PORTRAIT.${g}`} label={GUY_INFO[g].short} /></div>
              <span className="nm" style={{ color: GUY_INFO[g].accent }}>{GUY_INFO[g].short}</span>
              <span className="mini-bar"><i style={{ width: `${Math.min(100, (chem / config.seasonGate) * 100)}%`, background: GUY_INFO[g].accent }} /></span>
            </button>
          );
        })}
      </div>

      <Hotspot x={17} y={60} icon="wardrobe" label="Wardrobe" n={newItems} onClick={() => go('wardrobe')} />
      <Hotspot x={82} y={47} icon="memories" label="Memory Board" n={unseenMem} onClick={() => go('memories')} />
      <Hotspot x={74} y={68} icon="stability" label="Stability" onClick={() => set({ bubble: { text: s.stab > 40 ? 'Holding. Barely. Like your posture.' : s.stab >= 20 ? 'The walls are getting thin. I can hear the other lives breathing.' : `${herName()}. I'm serious now. Do something good. Fast.`, key: Date.now() } })} />
      <Hotspot x={46} y={77} icon="redecorate" label="Redecorate" onClick={() => { go('design'); setTimeout(() => say('design'), 300); }} />
      {avatarsOn && <Hotspot x={12} y={24} icon="you" label="You" onClick={() => set({ avatarEdit: true })} />}
      <Hotspot x={88} y={24} icon="store" label="Store" onClick={() => { set({ storeOpen: true }); say('store'); }} />

      <Orb style={{ left: '24%', top: '40%' }} talking={talk} onClick={() => say('idle')} />
      <Bubble style={{ left: '30%', top: 'calc(40% - 70px)' }} />

      <div className="hub-banner">
        {nextGuy ? (
          <>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{GUY_INFO[nextGuy].short}'s timeline is waiting</div>
            </div>
            <button className="btn primary small" onClick={() => openTimeline(nextGuy)}>Enter</button>
          </>
        ) : (
          <>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>Episode 2 is being written</div>
            </div>
            <button className="btn ghost small" onClick={() => go('end')}>Status</button>
          </>
        )}
      </div>
    </div>
  );
}

/** A tappable spot in the studio, with one of the white line icons (public/icons/hub-<icon>.webp). */
function Hotspot({ x, y, icon, label, n, onClick }: { x: number; y: number; icon: string; label: string; n?: number; onClick: () => void }) {
  return (
    <button className="hotspot" style={{ left: `${x}%`, top: `${y}%` }} onClick={() => { audio.sfx('tap'); onClick(); }}>
      <span className="ring" style={{ position: 'relative' }}><img className="hub-ic" src={`${import.meta.env.BASE_URL}icons/hub-${icon}.webp`} alt="" draggable={false} />{!!n && <span className="badge-n">{n}</span>}</span>
      <span className="lbl">{label}</span>
    </button>
  );
}

/** One guy's timeline: season 1 episodes, chemistry toward the season gate. */
export function TimelineScreen() {
  const g = useGame((x) => x.timelineGuy) ?? 'DANIEL';
  const s = useGame((x) => x.save);
  const { go, startEpisode, toast } = useGame.getState();
  const season = seasons[g];
  const chem = s.chem[g];
  return (
    <div className="page">
      <div className="scroll" style={{ flex: 1 }}>
        <div className="hero">
          <Img code={`PORTRAIT.${g}`} label={GUY_INFO[g].short} />
          <div className="ttl">
            <h1>{GUY_INFO[g].name}</h1>
            <div className="fine">{GUY_INFO[g].vibe}</div>
          </div>
        </div>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0 }}><TopBar back={() => go('hub')} title="Studio" /></div>
        <div className="gate">
          <b>{season.title}</b>
          <div className="fine" style={{ marginTop: 4 }}>{season.tagline}</div>
          <div className="track"><i style={{ width: `${Math.min(100, (chem / config.seasonGate) * 100)}%`, background: GUY_INFO[g].accent }} /></div>
        </div>
        <h2 className="section-title">Episodes</h2>
        <div className="list">
          {season.episodes.map((e, k) => {
            const playable = k === 0;
            const st = s.episodes[e.id];
            const inProgress = s.run?.ep === e.id;
            return (
              <button key={e.id} className={`ep-card ${playable ? '' : 'locked'}`} onClick={() => {
                if (!playable) { toast('Episode coming soon'); audio.sfx('fail'); return; }
                if (inProgress) useGame.getState().continueGame(); else startEpisode(e.id);
              }}>
                <div className="cv"><Img code={playable ? `SPLIT.${g}` : `PORTRAIT.${g}`} />{!playable && <span className="lock">🔒</span>}</div>
                <div>
                  <div className="k">Episode {k + 1}</div>
                  <h3>{e.title}</h3>
                </div>
                <span className={`status-chip ${playable && !st?.done ? 'live' : ''}`}>{!playable ? 'Soon' : inProgress ? 'Resume' : st?.done ? 'Replay ↻' : 'Play'}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
