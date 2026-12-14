import { herName, named } from '../game/avatar';
import { useEffect, useState } from 'react';
import { useGame } from '../state/store';
import { mediaUrl, Img } from '../components/Media';
import { Gem, Orb } from '../components/Bits';
import { beatCode, config, GUY_INFO, itemById, memoryScenes, RARITY_LABEL, type Item } from '../content';
import { audio } from '../audio/audio';

const best = (its: Item[]) => (its.some((i) => i.rarity === 'legendary') ? 'legendary' : its.some((i) => i.rarity === 'rare') ? 'rare' : 'common');

const SPARKS = Array.from({ length: 28 }, (_, k) => ({ a: (k * 137.5) % 360, d: 120 + ((k * 53) % 140), s: 4 + (k % 4) * 2, c: ['#7dffc4', '#b48cff', '#ff8fc8', '#ffc478', '#ffffff'][k % 5], t: 0.55 + ((k * 7) % 5) * 0.08 }));

/** A pull: a designer box in a flaring, pulsing light ("Free gift" or "New design"), tap to reveal, a burst
 *  of light and colour, then the pieces and their memories. */
export function PullOverlay() {
  const ps = useGame((s) => s.pullShow);
  const gems = useGame((s) => s.save.wallet.gems);
  const run = useGame((s) => s.save.run);
  const { openChest, closePull, rerollPull, say } = useGame.getState();
  const [phase, setPhaseRaw] = useState<'ready' | 'burst' | 'open'>('ready');
  const [idx, setIdx] = useState(0);
  const [tapped, setTapped] = useState(false);
  // the overlay stays mounted between pulls: reset as soon as a new pull arrives, not one effect later
  const sig = `${ps?.source}|${ps?.items.map((i) => i.id).join()}`;
  const [seenSig, setSeenSig] = useState(sig);
  if (sig !== seenSig) { setSeenSig(sig); setIdx(0); if (!tapped) setPhaseRaw('ready'); }
  const setPhase = setPhaseRaw;
  const tier = ps && ps.items.length ? best(ps.items) : 'common';

  const burst = () => {
    setPhase('burst');
    audio.sfx('chest');
    setTimeout(() => { setPhase('open'); setTapped(false); const t = best(useGame.getState().pullShow?.items ?? []); audio.sfx(t); say(t); }, 1100);
  };
  useEffect(() => {
    if (!ps) return;
    setIdx(0);
    if (ps.source === 'story' && !ps.items.length) { if (!tapped) { setPhase('ready'); say('freePull'); } return; }
    // the story's free draw: the pieces arrive after the tap, so the burst follows straight on
    if (tapped && ps.items.length) burst();
  }, [ps?.items.map((i) => i.id).join(), ps?.source]);

  if (!ps) return null;

  if (phase !== 'open' || !ps.items[idx]) {
    const free = ps.free || ps.source === 'gift';
    const reveal = () => {
      if (phase !== 'ready') return;
      audio.sfx('tap');
      if (!ps.items.length) { setTapped(true); openChest(); } else burst();
    };
    return (
      <div className={`overlay gift-stage ${phase === 'burst' ? 'bursting' : ''}`} onClick={reveal} role="button" aria-label="Tap to reveal">
        <div className="gift-flare"><span className="rays" /><span className="core" /><span className="halo" /></div>
        <p className="gift-label">{free ? 'Free gift' : 'New design'}</p>
        <div className="gift-box">
          <div className="gb-lid"><span className="gb-ribbon-v" /></div>
          <div className="gb-base"><span className="gb-ribbon-v" /><span className="gb-mark">FLARE</span><span className="gb-sub">atelier</span></div>
          <div className="gb-bow"><span className="l" /><span className="r" /><span className="k" /></div>
        </div>
        <p className="gift-tap">Tap to reveal</p>
        {phase === 'burst' && (
          <div className={`gift-burst ${tier}`}>
            <span className="flash" /><span className="ring r1" /><span className="ring r2" /><span className="ring r3" />
            {SPARKS.map((p, k) => <i key={k} style={{ ['--a' as string]: `${p.a}deg`, ['--d' as string]: `${p.d}px`, ['--s' as string]: `${p.s}px`, ['--c' as string]: p.c, animationDuration: `${p.t}s` } as React.CSSProperties} />)}
          </div>
        )}
      </div>
    );
  }

  const canReroll = ps.source === 'story' && ps.canReroll && !run?.date?.rerollUsed;
  const rerollBtn = canReroll && (
    <button className="btn ghost small" disabled={gems < config.prices.reroll} onClick={rerollPull}>
      Pull again · <Gem size={12} /> {config.prices.reroll} <span className="disc">Discounted</span>
    </button>
  );

  if (ps.items.length === 2) {
    // one draw, two cards (CGI copy)
    return (
      <div className="overlay">
        <div className="pull-pair">
          {ps.items.map((it, k) => (
            <div key={`${it.id}${k}`} className="pull-result" style={{ animationDelay: `${k * 0.18}s` }}>
              <span className={`badge ${it.rarity}`} style={{ fontSize: 10, padding: '3px 9px' }}>{RARITY_LABEL[it.rarity]}</span>
              <div className={`big-card ${it.rarity}`}>
                <img src={mediaUrl(`ITEM.${it.id}`)} alt="" />
                <div className="info"><h3>{it.name}</h3></div>
              </div>
            </div>
          ))}
        </div>
        <button className="btn primary wide" style={{ maxWidth: 340, marginTop: 14 }} onClick={closePull}>Keep them</button>
        {rerollBtn}
      </div>
    );
  }

  if (ps.items.length > 1) {
    return (
      <div className="overlay">
        <h2 className="display" style={{ fontSize: 30, margin: '0 0 14px' }}>{ps.items.length} pieces</h2>
        <div className="ten-grid">
          {ps.items.map((it, k) => (
            <div key={k} className={`mini ${it.rarity}`} style={{ animationDelay: `${k * 0.08}s` }} ><img src={mediaUrl(`ITEM.${it.id}`)} alt={it.name} />
            </div>
          ))}
        </div>
        <button className="btn primary" style={{ marginTop: 16 }} onClick={closePull}>Add to wardrobe</button>
      </div>
    );
  }

  const it = ps.items[idx];
  return (
    <div className="overlay">
      <div className="pull-result" key={it.id}>
        <span className={`badge ${it.rarity}`} style={{ fontSize: 11, padding: '4px 10px' }}>{RARITY_LABEL[it.rarity]}</span>
        <div className={`big-card ${it.rarity}`}>
          <img src={mediaUrl(`ITEM.${it.id}`)} alt="" />
          <div className="info">
            <h3>{it.name}</h3>
          </div>
        </div>
        <button className="btn primary wide" onClick={closePull}>{ps.source === 'gift' ? 'Thank Theo' : 'Keep it'}</button>
        {rerollBtn}
      </div>
    </div>
  );
}

/** Memory player: commons are a POV photo, rares a short VN scene, legendaries a slow cinematic slideshow. */
export function MemoryViewer() {
  const id = useGame((s) => s.memoryView);
  const set = useGame((s) => s.set);
  const [beat, setBeat] = useState(0);
  const [line, setLine] = useState(0);
  useEffect(() => { setBeat(0); setLine(0); }, [id]);
  if (!id) return null;
  const close = () => set({ memoryView: null });

  if (id === 'M00') {
    return (
      <div className="mem-view" onClick={close}>
        <Img code="HUB00.4.1" className="kb" />
        <div className="cap dialogue nar" style={{ position: 'absolute' }}><p>Falling. Light everywhere. Her. And one thought: not again.</p></div>
        <Orb style={{ right: 20, top: 60 }} />
      </div>
    );
  }
  const scene = memoryScenes[id];
  if (!scene) return <PolaroidView id={id} onClose={close} />;
  const b = scene.beats[beat];
  const ln = b.lines[line];
  const legendary = id.startsWith('L');
  const nextLine = () => {
    if (line + 1 < b.lines.length) setLine(line + 1);
    else if (beat + 1 < scene.beats.length) { setBeat(beat + 1); setLine(0); }
    else close();
  };
  return (
    <div className="mem-view" onClick={nextLine}>
      <div key={beat} style={{ position: 'absolute', inset: 0, animation: 'fadeIn .9s ease both' }}><Img code={beatCode(id, scene, beat)} className={legendary ? 'kb' : ''} /></div>
      <div className="vignette" />
      <div className="mem-label">{scene.title}</div>
      {ln && (
        <div className={`dialogue ${ln.who === 'NAR' ? 'nar' : ''}`} key={`${beat}.${line}`}>
          {ln.who !== 'NAR' && <span className="who" style={{ color: ln.who === 'ALICIA' ? '#f3c9a8' : GUY_INFO[scene.guy].accent }}>{ln.who === 'ALICIA' ? herName() : GUY_INFO[scene.guy].short}</span>}
          <p>{named(ln.text)}</p><span className="more">{beat + 1}/{scene.beats.length}</span>
        </div>
      )}
      <button className="icon-btn" style={{ position: 'absolute', top: 'calc(var(--safe-top) + 12px)', right: 12, zIndex: 5 }} onClick={(e) => { e.stopPropagation(); close(); }} aria-label="Close">✕</button>
    </div>
  );
}

function PolaroidView({ id, onClose }: { id: string; onClose: () => void }) {
  const it = itemById.get(id);
  if (!it) return null;
  return (
    <div className="mem-view" onClick={onClose}>
      <div className="polaroid">
        <div className="pf"><img src={mediaUrl(`MEM.${id}`)} alt="" onError={(e) => ((e.target as HTMLImageElement).src = mediaUrl(`ITEM.${id}`))} /><div className="hand">{it.memory}</div></div>
      </div>
    </div>
  );
}

/** After an outfit: a separate card for the memory it carries. */
export function MemCard() {
  const mc = useGame((s) => s.memCard);
  const { closeMemCard, set } = useGame.getState();
  useEffect(() => { if (mc) audio.sfx('rare'); }, [mc]);
  if (!mc) return null;
  const it = itemById.get(mc.ids[0]);
  if (!it || !it.guy) { closeMemCard(); return null; }
  const scene = memoryScenes[it.id];
  const accent = GUY_INFO[it.guy].accent;
  const play = () => { closeMemCard(); set({ memoryView: it.id }); };
  return (
    <div className="overlay memcard-wrap">
      <div className="memcard" style={{ ['--accent' as string]: accent }}>
        <div className="memcard-img"><Img code={scene ? beatCode(it.id, scene, 0) : `MEM.${it.id}`} /></div>
        <h3>Memory unlocked</h3>
        <p className="fine">{scene ? scene.title : `A memory with ${GUY_INFO[it.guy].short}`}{mc.ids.length > 1 ? ` · +${mc.ids.length - 1} more` : ''}</p>
        <button className="btn primary wide" onClick={play}>▶ Play memory</button>
        <button className="btn ghost small" onClick={closeMemCard}>Later</button>
      </div>
    </div>
  );
}
