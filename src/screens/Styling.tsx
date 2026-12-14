import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../state/store';
import { mediaUrl } from '../components/Media';
import { ItemCard, Gem, Logo } from '../components/Bits';
import { config, items, SLOT_LABEL, story, type Slot } from '../content';
import { itemHints } from '../game/scoring';
import { cachedLook, dressLook, forgetLook, lookKey } from '../live/looks';
import { audio } from '../audio/audio';
import { ART } from '../variant';

export const DATE_TITLE: Record<string, string> = ART === 'cgi' ? {
  TUT01: 'The storm look',
  D01: 'Freshers Formal',
  T01: 'First date: The Low Note',
  K01: 'The Vellistra Gala',
} : {
  TUT01: 'The storm look',
  D01: 'The Winter Formal',
  T01: 'Disguise Theo',
  K01: 'The Vellistra Gala',
};

const SLOT_ICON: Record<Slot, string> = { dress: '👗', shoes: '👠', shirt: '👕', pants: '👖', handbag: '👜', jacket: '🧥' };
const HIS_ICON: Partial<Record<Slot, string>> = { shoes: '👞' };

/** Cover Club style: the character stays on screen wearing the look; slots along the bottom open a drawer. */
export function Styling() {
  const s = useGame((x) => x.save);
  const run = s.run!;
  const dr = run.date!;
  const d = story.dates[dr.id];
  const { wear, confirmLook, stylingPull } = useGame.getState();
  const [open, setOpen] = useState<Slot | null>(null);
  const [tip, setTip] = useState(0);
  const forWho = d.who === 'HER' ? 'her' : 'him';
  const filled = d.slots.every((sl) => dr.worn[sl]);
  const live = s.settings.live && !!s.settings.proxyUrl;

  // The picture on screen is edited one piece at a time: each pick changes only that piece of what is shown,
  // so the place, the pose and the rest of the outfit stay as they are. Each look is cached.
  const key = lookKey(d.id, dr.worn);
  const [shown, setShown] = useState<{ url: string; worn: Partial<Record<Slot, string>> }>(() => {
    const hit = cachedLook(key);
    return hit ? { url: hit, worn: { ...dr.worn } } : { url: mediaUrl(`LOOK.${d.id}`), worn: {} };
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(key);
  useEffect(() => {
    latest.current = key;
    const hit = cachedLook(key);
    if (hit) { setShown({ url: hit, worn: { ...dr.worn } }); setBusy(false); return; }
    if (!Object.values(dr.worn).some(Boolean)) { setShown({ url: mediaUrl(`LOOK.${d.id}`), worn: {} }); setBusy(false); return; }
    if (!live) { setFailed(true); return; }
    setBusy(true);
    const from = shown;
    const t = setTimeout(() => {
      dressLook(s.settings.proxyUrl, d.id, from.url, from.worn, dr.worn, config.live.revealTimeoutMs)
        .then((url) => { if (latest.current === key) { setShown({ url, worn: { ...dr.worn } }); setBusy(false); setFailed(false); audio.sfx('common'); } })
        .catch(() => { if (latest.current === key) { setBusy(false); setFailed(true); } });
    }, 450);
    return () => clearTimeout(t);
  }, [key, live]);

  // the drawer closes on its own after a pick (slides down and fades), so the look can be seen
  const [closing, setClosing] = useState(false);
  const closeDrawer = () => { if (!open || closing) return; setClosing(true); setTimeout(() => { setOpen(null); setClosing(false); }, 380); };
  const toggleSlot = (sl: Slot) => { if (closing) return; setOpen(open === sl ? null : sl); };

  const owned = useMemo(() => (open ? items.filter((i) => s.owned[i.id] && i.for === forWho && i.slot === open)
    .sort((a, b) => ['legendary', 'rare', 'common', 'basic'].indexOf(a.rarity) - ['legendary', 'rare', 'common', 'basic'].indexOf(b.rarity)) : []), [open, s.owned]);
  const worn = d.slots.map((sl) => dr.worn[sl]).filter(Boolean) as string[];
  const tips = d.tips ?? [];
  const tipNow = !d.guy ? (filled ? tips[2] : worn.length ? tips[1] : open ? tips[1] : tips[0]) : null;
  useEffect(() => setTip((t) => t + 1), [tipNow]);

  return (
    <div className="screen styling2">
      <div className="look-stage">
        <img key={shown.url} className="look-img" src={shown.url} alt="" onError={() => { forgetLook(key); setShown({ url: mediaUrl(`LOOK.${d.id}`), worn: {} }); }} />
        {/* without live renders, the pieces she has on show beside her */}
        {failed && !busy && worn.length > 0 && (
          <div className="look-chips">{worn.map((id) => <img key={id} src={mediaUrl(`ITEM.${id}`)} alt="" />)}</div>
        )}
      </div>

      <div className="topbar story-bar">
        <Logo size={18} />
        <span className="spacer" />
        <span className="pill"><Gem /> {s.wallet.gems.toLocaleString()}</span>
      </div>
      {/* the brief sits at the bottom, over the slots, and fades away while a drawer is open */}
      <div className={`date-foot ${open && !closing ? 'hide' : ''}`}>
        {tipNow && <div className="coach" key={tip}>{tipNow}</div>}
        <div className="date-head">
          <h2>{DATE_TITLE[d.id] ?? 'Style the date'}</h2>
          <p>{d.brief}</p>
        </div>
      </div>
      {busy && <div className="look-progress" role="status" aria-label="Making the new look"><span /></div>}

      {open && (
        <div className={`drawer ${closing ? 'closing' : ''}`} key={open}>
          <div className="drawer-head">
            <b>{SLOT_LABEL[open]}</b>
            <button className="icon-btn" onClick={closeDrawer} aria-label="Close">✕</button>
          </div>
          <div className="scroll drawer-grid">
            <div className="grid3">
              <button className="card pull-card" onClick={() => stylingPull()}>
                <span style={{ fontSize: 24 }}>🎁</span>
                <span style={{ fontSize: 11, fontWeight: 800 }}>Pull</span>
                <span className="pill" style={{ padding: '3px 8px', fontSize: 11 }}><Gem size={12} /> {config.prices.chest}</span>
              </button>
              {owned.map((it) => {
                const ch = s.owned[it.id].charges;
                const on = dr.worn[open] === it.id;
                const h = d.guy ? itemHints(d, it.id) : undefined;
                return (
                  <ItemCard key={it.id} item={it} on={on} out={ch === 0} hints={h && h.taste ? { taste: true, setting: false, boost: false } : undefined}
                    onClick={() => { if (ch === 0) { useGame.getState().toast('This piece needs a rest'); return; } audio.sfx('tap'); wear(open, on ? null : it.id); closeDrawer(); }} />
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="slot-bar">
        {d.slots.map((sl) => {
          const id = dr.worn[sl];
          return (
            <button key={sl} className={`slot-btn ${open === sl ? 'on' : ''} ${id ? 'filled' : ''}`} onClick={() => { audio.sfx('tap'); toggleSlot(sl); }} aria-label={SLOT_LABEL[sl]}>
              {id ? <img src={mediaUrl(`ITEM.${id}`)} alt="" /> : <span className="ic">{(forWho === 'him' && HIS_ICON[sl]) || SLOT_ICON[sl]}</span>}
            </button>
          );
        })}
        <button className="btn primary done-btn" disabled={!filled} onClick={() => { setOpen(null); confirmLook(); }}>Done</button>
      </div>
    </div>
  );
}
