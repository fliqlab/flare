import { AVATAR_PRICE, avatarsOn, herName } from '../game/avatar';
import { useEffect, useState } from 'react';
import { useGame } from '../state/store';
import { Gem, ItemCard, TopBar } from '../components/Bits';
import { Img } from '../components/Media';
import { beatCode, config, GUY_INFO, GUYS, items, memoryScenes, SLOT_LABEL, studio, type Guy, type Slot } from '../content';
import { RULES } from '../content';
import { legendaryChance } from '../game/gacha';
import { audio } from '../audio/audio';

/** The Wardrobe doubles as the pull hub. Pulls here can give any guy's pieces. */
export function Wardrobe() {
  const s = useGame((x) => x.save);
  const { go, wardrobePull, set, patch } = useGame.getState();
  const [who, setWho] = useState<'her' | 'him'>('her');
  const [slot, setSlot] = useState<Slot | 'all'>('all');
  useEffect(() => () => patch((x) => ({ ...x, owned: Object.fromEntries(Object.entries(x.owned).map(([k, v]) => [k, { ...v, seen: true }])) })), []);
  const slots: Slot[] = who === 'her' ? ['dress', 'shirt', 'pants', 'shoes', 'handbag', 'jacket'] : ['shirt', 'pants', 'shoes', 'jacket'];
  const list = items.filter((i) => s.owned[i.id] && i.for === who && (slot === 'all' || i.slot === slot))
    .sort((a, b) => ['legendary', 'rare', 'common', 'basic'].indexOf(a.rarity) - ['legendary', 'rare', 'common', 'basic'].indexOf(b.rarity));
  const total = Object.keys(s.owned).length;
  const toPity = config.pity.hard - s.pity;
  return (
    <div className="page">
      <TopBar back={() => go('hub')} title="Studio" />
      <div className="page-head"><h1>Wardrobe</h1><div className="fine">{total} pieces · pulls here can give any guy's pieces and memories</div></div>
      <div style={{ display: 'flex', gap: 8, padding: '4px 14px 12px' }}>
        <button className="btn primary" style={{ flex: 1 }} onClick={() => { audio.sfx('tap'); wardrobePull(1); }}>Pull ×1{RULES.cardsPerDraw > 1 ? ` · ${RULES.cardsPerDraw} cards` : ''} · <Gem size={13} /> {config.prices.chest}</button>
        <button className="btn gold" style={{ flex: 1 }} onClick={() => { audio.sfx('tap'); wardrobePull(10); }}>×10{RULES.cardsPerDraw > 1 ? ` · ${10 * RULES.cardsPerDraw}` : ''} · <Gem size={13} /> {config.prices.tenPull.toLocaleString()}</button>
      </div>
      {avatarsOn && (
        <button className="btn ghost" style={{ margin: '0 14px 12px', width: 'calc(100% - 28px)' }} onClick={() => { audio.sfx('tap'); set({ avatarEdit: true }); }}>
          Change your look · <Gem size={13} /> {AVATAR_PRICE} · rename free
        </button>
      )}
      <div className="fine" style={{ padding: '0 16px 10px' }}>Legendary guaranteed in {toPity} {RULES.cardsPerDraw > 1 ? 'cards' : 'pulls'} · now {(legendaryChance(s.pity) * 100).toFixed(0)}% · 10-pulls include a rare or better</div>
      <div className="filters">
        <button className={`filter ${who === 'her' ? 'on' : ''}`} onClick={() => { setWho('her'); setSlot('all'); }}>For {herName()}</button>
        <button className={`filter ${who === 'him' ? 'on' : ''}`} onClick={() => { setWho('him'); setSlot('all'); }}>For him</button>
        <span style={{ width: 8 }} />
        <button className={`filter ${slot === 'all' ? 'on' : ''}`} onClick={() => setSlot('all')}>All</button>
        {slots.map((sl) => <button key={sl} className={`filter ${slot === sl ? 'on' : ''}`} onClick={() => setSlot(sl)}>{SLOT_LABEL[sl]}</button>)}
      </div>
      <div className="scroll" style={{ flex: 1 }}>
        <div className="grid3">
          {list.map((it) => <ItemCard key={it.id} item={it} charges={s.owned[it.id].charges} onClick={() => it.memory ? set({ memoryView: it.id }) : useGame.getState().toast('Basics carry no memory')} />)}
          {!list.length && <p className="fine" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 30 }}>Nothing here yet. Pull to fill it.</p>}
        </div>
      </div>
    </div>
  );
}

/** Every memory card. Main-timeline (Fragment) memories first. */
export function MemoryBoard() {
  const s = useGame((x) => x.save);
  const { go, set, patch } = useGame.getState();
  const [g, setG] = useState<Guy | 'MAIN'>('MAIN');
  useEffect(() => () => patch((x) => ({ ...x, seen: { ...x.seen, ...Object.fromEntries(x.memories.map((m) => [`mem:${m}`, true])) } })), []);
  const all = g === 'MAIN' ? [] : items.filter((i) => i.guy === g && i.memory).sort((a, b) => ['legendary', 'rare', 'common'].indexOf(a.rarity) - ['legendary', 'rare', 'common'].indexOf(b.rarity));
  const count = (gg: Guy) => items.filter((i) => i.guy === gg && s.owned[i.id]).length;
  return (
    <div className="page">
      <TopBar back={() => go('hub')} title="Studio" />
      <div className="page-head"><h1>Memory Board</h1><div className="fine">Every outfit carries a memory. Wear his memories on his dates for a boost.</div></div>
      <div className="filters">
        <button className={`filter ${g === 'MAIN' ? 'on' : ''}`} onClick={() => setG('MAIN')}>✦ The Fragment</button>
        {GUYS.map((gg) => <button key={gg} className={`filter ${g === gg ? 'on' : ''}`} onClick={() => setG(gg)} style={g === gg ? { background: GUY_INFO[gg].accent } : undefined}>{GUY_INFO[gg].short} · {count(gg)}/{items.filter((i) => i.guy === gg).length}</button>)}
      </div>
      <div className="scroll" style={{ flex: 1 }}>
        {g === 'MAIN' ? (
          <div className="board">
            {s.memories.includes('M00') ? (
              <button className="mem-tile" onClick={() => set({ memoryView: 'M00' })}><Img code="HUB00.4.1" /><span className="t">The Fall</span></button>
            ) : <div className="mem-tile locked">?</div>}
            {[1, 2, 3, 4, 5].map((k) => <div key={k} className="mem-tile locked" title="Jump timelines to unlock">✦</div>)}
            <p className="fine" style={{ gridColumn: '1 / -1' }}>Every time you jump timelines, the Fragment remembers a little more.</p>
          </div>
        ) : (
          <div className="board">
            {all.map((it) => s.owned[it.id] ? (
              <button key={it.id} className="mem-tile" onClick={() => set({ memoryView: it.id })}>
                <Img code={memoryScenes[it.id] ? beatCode(it.id, memoryScenes[it.id], 0) : `MEM.${it.id}`} />
                <span className="r"><span className={`badge ${it.rarity}`}>{it.rarity}</span></span>
                <span className="t">{memoryScenes[it.id]?.title ?? it.memory}</span>
              </button>
            ) : <div key={it.id} className="mem-tile locked">{it.rarity === 'legendary' ? '★' : it.rarity === 'rare' ? '◆' : '?'}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Aesthetic-style studio design: walls -> floor -> furniture, each an edit of the last. */
export function Design() {
  const s = useGame((x) => x.save);
  const { go, placeStudio } = useGame.getState();
  const [slotIdx, setSlotIdx] = useState(() => Math.max(0, Math.min(2, s.studio.design.indexOf('0') === -1 ? 2 : s.studio.design.indexOf('0'))));
  const slot = studio.slots[slotIdx];
  const design = s.studio.design;
  return (
    <div className="page">
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <div className="shot-layer"><Img code={`STUDIO.${design}`} /><div className="vignette" /></div>
        <div style={{ position: 'relative', zIndex: 3 }}><TopBar back={() => go('hub')} title="Studio" /></div>
      </div>
      <div style={{ background: '#121019', borderTop: '1px solid var(--line)', padding: '12px 0 calc(var(--safe-bottom) + 14px)' }}>
        <div className="slot-tabs">
          {studio.slots.map((sl, i) => {
            const open = i === 0 || !design.slice(0, i).includes('0');
            return <button key={sl.id} className={`slot-tab ${i === slotIdx ? 'on' : ''}`} style={{ opacity: open ? 1 : 0.4 }} onClick={() => open ? setSlotIdx(i) : useGame.getState().toast(`Choose ${studio.slots[i - 1].label.toLowerCase()} first`)}>{sl.label}{design[i] !== '0' && <span className="dot" />}</button>;
          })}
        </div>
        <div className="design-swatches">
          {slot.options.map((o) => {
            const key = `${slot.id}.${o.id}`;
            const owned = s.studio.owned.includes(key);
            const price = owned ? 'Owned' : !s.studio.freeUsed ? 'Free' : o.price.gems ? `💎 ${o.price.gems}` : `🪙 ${o.price.coins}`;
            return (
              <button key={o.id} className={`swatch ${design[slotIdx] === o.id ? 'on' : ''}`} onClick={() => { if (placeStudio(slotIdx, o.id)) { audio.sfx('chem'); if (slotIdx < 2) setTimeout(() => setSlotIdx(slotIdx + 1), 500); } }}>
                <span>{o.label}</span><span className="p">{price}</span>
              </button>
            );
          })}
        </div>
        <p className="fine" style={{ padding: '10px 16px 0', margin: 0 }}>{slot.options.find((o) => o.id === design[slotIdx])?.desc ?? 'Pick a look. Your first change is free.'}</p>
      </div>
    </div>
  );
}
